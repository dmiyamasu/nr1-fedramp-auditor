/**
 * apmAuditService.js
 *
 * Audits APM applications for FedRAMP endpoint compliance across one or more
 * accounts, using ONLY the New Relic `nr1` SDK (NerdGraphQuery + NrqlQuery).
 *
 * Signals, in order:
 *
 *   1. ApplicationAgentContext `fedramp` flag (fast path) — one NRQL per
 *      account. Checked 2026-12-28: a boolean `fedramp` attribute exists on the
 *      events of one FedRAMP-marked account, but NOT on a commercial account nor
 *      on a second FedRAMP-marked account. So only rows carrying a real
 *      true/false count (fedramp=true => COMPLIANT, false => NON-COMPLIANT); a
 *      row without it is NOT covered and falls through to step 2. The event is
 *      APM-only, its `host` is the app hostname (NOT the collector), and its
 *      `licenseKey` must never be selected or surfaced.
 *
 *   2. COLLECTOR HOST — entities(guids).applicationInstancesV2 ->
 *      agentSettingsAttributes/environmentAttributes collector host
 *      (newrelic.host / newrelic.collector.host) for every instance step 1 did
 *      not cover. gov-collector.newrelic.com is COMPLIANT. Verified against real
 *      data on a commercial account.
 *
 *   3. entitySearch enumerates the APM apps; CHECK MANUALLY when neither signal
 *      is available.
 *
 * Inside a FedRAMP account the `nr1` session targets gov-api automatically.
 */

import { NerdGraphQuery, NrqlQuery } from 'nr1';
import {
  COMPLIANCE_STATUS,
  APM,
  classifyApmFedrampFlag,
  classifyApmCollectorHost,
  hasFedrampFlag,
  rollUpAppStatus,
} from '../constants/endpoints';
import { rawFacets, rawValue, assertNoNrqlError } from '../utils/nrqlRaw';

export const BATCH_SIZE = 5; // apps per entities() request (fallback path)
export const MAX_CONCURRENCY = 3;
const MAX_RETRIES = 4;
const BASE_BACKOFF_MS = 500;
export const REPORTING_ONLY_DEFAULT = true;
export const SOURCE = Object.freeze({ AAC: 'ApplicationAgentContext', INSTANCES: 'applicationInstancesV2' });

/* -------------------------------------------------------------------------- */
/* Async utilities                                                            */
/* -------------------------------------------------------------------------- */

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function isRetryable(error) {
  const msg = (error && (error.message || String(error))) || '';
  return /\b(429|500|502|503|504|timeout|rate limit|too many requests)\b/i.test(msg);
}

export async function withRetry(fn, { retries = MAX_RETRIES, baseDelay = BASE_BACKOFF_MS } = {}) {
  let attempt = 0;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    try {
      return await fn();
    } catch (error) {
      attempt += 1;
      if (attempt > retries || !isRetryable(error)) throw error;
      // eslint-disable-next-line no-await-in-loop
      await sleep(baseDelay * 2 ** (attempt - 1) + Math.random() * baseDelay);
    }
  }
}

export async function runWithConcurrency(items, worker, limit = MAX_CONCURRENCY) {
  const results = new Array(items.length);
  let next = 0;
  async function runner() {
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const current = next;
      next += 1;
      if (current >= items.length) return;
      // eslint-disable-next-line no-await-in-loop
      results[current] = await worker(items[current], current);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) || 0 }, () => runner()));
  return results;
}

export function chunk(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

function throwOnGraphErrors(result, label) {
  if (result && result.errors && result.errors.length) {
    throw new Error(`${label}: ${result.errors.map((e) => e.message).join('; ')}`);
  }
}

/* -------------------------------------------------------------------------- */
/* 1. Entity discovery                                                        */
/* -------------------------------------------------------------------------- */

const ENTITY_SEARCH_QUERY = `
  query SearchAllApmEntities($query: String!, $cursor: String) {
    actor {
      entitySearch(query: $query) {
        results(cursor: $cursor) {
          nextCursor
          entities {
            guid
            name
            accountId
            ... on ApmApplicationEntityOutline { language }
          }
        }
      }
    }
  }
`;

export function buildEntitySearchQuery(accountIds, reportingOnly = REPORTING_ONLY_DEFAULT) {
  let q = "domain = 'APM' AND type = 'APPLICATION'";
  if (reportingOnly) q += " AND reporting = 'true'";
  if (Array.isArray(accountIds) && accountIds.length) {
    q += ` AND accountId IN (${accountIds.map((id) => Number(id)).join(', ')})`;
  }
  return q;
}

export async function searchApmEntities({ accountIds, reportingOnly, onProgress } = {}) {
  const query = buildEntitySearchQuery(accountIds, reportingOnly);
  const entities = [];
  let cursor = null;
  do {
    // eslint-disable-next-line no-await-in-loop
    const result = await withRetry(() =>
      NerdGraphQuery.query({ query: ENTITY_SEARCH_QUERY, variables: { query, cursor } })
    );
    throwOnGraphErrors(result, 'entitySearch');
    const results = result?.data?.actor?.entitySearch?.results;
    for (const ent of (results && results.entities) || []) if (ent && ent.guid) entities.push(ent);
    cursor = (results && results.nextCursor) || null;
    if (onProgress) onProgress({ found: entities.length });
  } while (cursor);
  return entities;
}

/* -------------------------------------------------------------------------- */
/* 2a. OPTIONAL — ApplicationAgentContext (per-instance fedramp flag)         */
/* -------------------------------------------------------------------------- */

export const AGENT_CONTEXT_NRQL =
  'FROM ApplicationAgentContext' +
  " SELECT latest(fedramp) AS fedramp, latest(host) AS host," +
  ' latest(`agent.version`) AS agentVersion, latest(`agent.language`) AS language' +
  ' FACET appName, instanceName, `entity.guid` SINCE 1 day ago LIMIT MAX';

/**
 * Run the ApplicationAgentContext query per account and return per-instance
 * context rows. Non-fatal per account: if the event type is absent the query
 * errors/returns nothing and those apps fall through to the collector-host path.
 * Rows may have `fedramp: null` (attribute not reported); see auditApm.
 *
 * @returns {Promise<Array<{accountId,appName,instanceName,guid,fedramp,host,agentVersion,language}>>}
 */
export async function fetchAgentContext({ accountIds, onProgress } = {}) {
  const ids = (accountIds || []).map(Number).filter(Boolean);
  const rows = [];
  let done = 0;
  await runWithConcurrency(
    ids,
    async (accountId) => {
      try {
        const result = await withRetry(async () => {
          const res = await NrqlQuery.query({
            accountIds: [accountId],
            query: AGENT_CONTEXT_NRQL,
            formatType: NrqlQuery.FORMAT_TYPE.RAW,
          });
          assertNoNrqlError(res);
          return res;
        });
        for (const f of rawFacets(result)) {
          const nm = Array.isArray(f.name) ? f.name : [f.name];
          const r = f.results || [];
          rows.push({
            accountId,
            appName: nm[0] ?? null,
            instanceName: nm[1] ?? null,
            guid: nm[2] ?? null,
            fedramp: rawValue(r[0], 'fedramp', 'latest'),
            host: rawValue(r[1], 'host', 'latest'), // app hostname, NOT collector — identity only
            agentVersion: rawValue(r[2], 'agentVersion', 'latest'),
            language: rawValue(r[3], 'language', 'latest'),
          });
        }
      } catch (e) {
        if (onProgress) onProgress({ accountId, warning: e.message });
      } finally {
        done += 1;
        if (onProgress) onProgress({ done, total: ids.length });
      }
    },
    MAX_CONCURRENCY
  );
  return rows;
}

/* -------------------------------------------------------------------------- */
/* 2b. FALLBACK — applicationInstancesV2 collector host                       */
/* -------------------------------------------------------------------------- */

const BATCH_INSTANCES_QUERY = `
  query GetBatchApmInstances($guids: [EntityGuid!]!) {
    actor {
      entities(guids: $guids) {
        guid
        account { id name }
        ... on ApmApplicationEntity {
          applicationInstancesV2 {
            applicationInstances {
              details { host id }
              agentSettingsAttributes { attribute value }
              environmentAttributes { attribute value }
            }
            nextCursor
          }
        }
      }
    }
  }
`;

const INSTANCES_QUERY = `
  query GetApmInstances($guid: EntityGuid!, $cursor: String) {
    actor {
      entity(guid: $guid) {
        account { id name }
        ... on ApmApplicationEntity {
          applicationInstancesV2(cursor: $cursor) {
            applicationInstances {
              details { host id }
              agentSettingsAttributes { attribute value }
              environmentAttributes { attribute value }
            }
            nextCursor
          }
        }
      }
    }
  }
`;

export async function fetchInstancesBatch(guids) {
  const result = await withRetry(() =>
    NerdGraphQuery.query({ query: BATCH_INSTANCES_QUERY, variables: { guids } })
  );
  throwOnGraphErrors(result, 'entities(guids)');
  const byGuid = new Map();
  for (const entity of result?.data?.actor?.entities || []) {
    if (!entity || !entity.guid) continue;
    const v2 = entity.applicationInstancesV2 || {};
    byGuid.set(entity.guid, {
      account: entity.account || {},
      instances: v2.applicationInstances || [],
      nextCursor: v2.nextCursor || null,
    });
  }
  return byGuid;
}

export async function fetchInstances(guid, { cursor = null, account = {}, instances = [] } = {}) {
  let acc = account;
  const all = [...instances];
  let cur = cursor;
  do {
    // eslint-disable-next-line no-await-in-loop
    const result = await withRetry(() =>
      NerdGraphQuery.query({ query: INSTANCES_QUERY, variables: { guid, cursor: cur } })
    );
    throwOnGraphErrors(result, 'entity.applicationInstancesV2');
    const entity = result?.data?.actor?.entity || {};
    acc = entity.account || acc;
    const v2 = entity.applicationInstancesV2 || {};
    all.push(...(v2.applicationInstances || []));
    cur = v2.nextCursor || null;
  } while (cur);
  return { account: acc, instances: all };
}

export function findCollectorHost(instance) {
  const keys = APM.COLLECTOR_HOST_KEYS;
  for (const source of ['agentSettingsAttributes', 'environmentAttributes']) {
    for (const attr of instance[source] || []) {
      const key = (attr.attribute || '').trim().toLowerCase();
      if (keys.includes(key)) return { value: (attr.value || '').trim(), source };
    }
  }
  return { value: null, source: null };
}

export function findBeaconHost(instance) {
  const keys = APM.BEACON_HOST_KEYS;
  for (const source of ['agentSettingsAttributes', 'environmentAttributes']) {
    for (const attr of instance[source] || []) {
      const key = (attr.attribute || '').trim().toLowerCase();
      if (keys.includes(key) && (attr.value || '').trim()) return (attr.value || '').trim();
    }
  }
  return null;
}

function baseRow(entity, account) {
  return {
    accountId: (account && account.id) || entity.accountId || null,
    accountName: (account && account.name) || '',
    appName: entity.name || '',
    language: entity.language || '',
    guid: entity.guid,
  };
}

export function rowsFromInstances(entity, account, instances) {
  if (!instances || instances.length === 0) {
    return [{ ...baseRow(entity, account), instanceHost: '', instanceId: '', collectorHostSetting: '', hostSource: '', source: SOURCE.INSTANCES, status: COMPLIANCE_STATUS.CHECK_MANUALLY, reason: 'No application instances returned.' }];
  }
  return instances.map((inst) => {
    const details = inst.details || {};
    const { value, source } = findCollectorHost(inst);
    const { status, reason } = classifyApmCollectorHost(value, findBeaconHost(inst));
    return {
      ...baseRow(entity, account),
      instanceHost: details.host || '',
      instanceId: details.id || '',
      collectorHostSetting: value === null ? '' : value,
      hostSource: source || '',
      source: SOURCE.INSTANCES,
      status,
      reason,
    };
  });
}

/* -------------------------------------------------------------------------- */
/* 3. Orchestration                                                           */
/* -------------------------------------------------------------------------- */

export async function auditApm({ accountIds, reportingOnly, onProgress } = {}) {
  const emit = (phase, info = {}) => onProgress && onProgress({ phase, ...info });

  emit('discovering');
  const entities = await searchApmEntities({ accountIds, reportingOnly, onProgress: (i) => emit('discovering', i) });

  const nrqlAccounts =
    accountIds && accountIds.length
      ? accountIds.map(Number)
      : Array.from(new Set(entities.map((e) => Number(e.accountId)).filter(Boolean)));

  // OPTIONAL: ApplicationAgentContext per account. Only rows with a real true/false
  // `fedramp` count; a row without it must not suppress the collector-host check.
  emit('agentContext', { done: 0, total: nrqlAccounts.length });
  const aacRows = (await fetchAgentContext({ accountIds: nrqlAccounts, onProgress: (i) => emit('agentContext', i) })).filter(
    (c) => hasFedrampFlag(c.fedramp)
  );

  const instanceRows = [];
  const coveredGuids = new Set();
  const entityByGuid = new Map(entities.map((e) => [e.guid, e]));

  for (const c of aacRows) {
    if (c.guid) coveredGuids.add(c.guid);
    const ent = (c.guid && entityByGuid.get(c.guid)) || {};
    const { status, reason } = classifyApmFedrampFlag(c.fedramp);
    instanceRows.push({
      accountId: c.accountId,
      accountName: '',
      appName: c.appName || ent.name || '',
      language: c.language || ent.language || '',
      guid: c.guid,
      instanceHost: c.host || '', // app hostname (identity), not collector
      instanceId: c.instanceName || '',
      collectorHostSetting: '', // not reported by this source
      hostSource: '',
      agentVersion: c.agentVersion || '',
      fedramp: c.fedramp,
      source: SOURCE.AAC,
      status,
      reason,
    });
  }

  // COLLECTOR HOST: every app the flag did not cover (in practice, all of them today).
  const uncovered = entities.filter((e) => !coveredGuids.has(e.guid));
  const batches = chunk(uncovered, BATCH_SIZE);
  emit('fallback', { done: 0, total: uncovered.length });
  let done = 0;
  const fallbackSets = await runWithConcurrency(
    batches,
    async (batch) => {
      const guids = batch.map((e) => e.guid);
      let fetched;
      try {
        fetched = await fetchInstancesBatch(guids);
      } catch {
        fetched = null;
      }
      const rows = [];
      for (const entity of batch) {
        if (fetched && fetched.has(entity.guid)) {
          let { account, instances } = fetched.get(entity.guid);
          const hit = fetched.get(entity.guid);
          if (hit.nextCursor) {
            try {
              // eslint-disable-next-line no-await-in-loop
              ({ account, instances } = await fetchInstances(entity.guid, { cursor: hit.nextCursor, account, instances }));
            } catch { /* keep first page */ }
          }
          rows.push(...rowsFromInstances(entity, account, instances));
        } else {
          // eslint-disable-next-line no-await-in-loop
          try {
            const { account, instances } = await fetchInstances(entity.guid);
            rows.push(...rowsFromInstances(entity, account, instances));
          } catch (e) {
            rows.push({ ...baseRow(entity), instanceHost: '', instanceId: '', collectorHostSetting: '', hostSource: '', source: SOURCE.INSTANCES, status: COMPLIANCE_STATUS.CHECK_MANUALLY, reason: `Lookup failed: ${e.message}` });
          }
        }
      }
      done += batch.length;
      emit('fallback', { done: Math.min(done, uncovered.length), total: uncovered.length });
      return rows;
    },
    MAX_CONCURRENCY
  );
  instanceRows.push(...fallbackSets.flat());

  // App-level rollup.
  const byGuid = new Map();
  for (const row of instanceRows) {
    const key = row.guid || row.appName;
    if (!byGuid.has(key)) {
      byGuid.set(key, { guid: row.guid, accountId: row.accountId, appName: row.appName, language: row.language, instanceCount: 0, statuses: [], sources: new Set() });
    }
    const app = byGuid.get(key);
    if (row.instanceId) app.instanceCount += 1;
    app.statuses.push(row.status);
    if (row.source) app.sources.add(row.source);
  }
  const appRows = Array.from(byGuid.values()).map((a) => ({
    guid: a.guid,
    accountId: a.accountId,
    appName: a.appName,
    language: a.language,
    instanceCount: a.instanceCount,
    source: Array.from(a.sources).join('+'),
    status: rollUpAppStatus(a.statuses),
  }));

  const countBy = (rows) =>
    rows.reduce(
      (acc, r) => {
        acc.total += 1;
        if (r.status === COMPLIANCE_STATUS.COMPLIANT) acc.compliant += 1;
        else if (r.status === COMPLIANCE_STATUS.NON_COMPLIANT) acc.nonCompliant += 1;
        else acc.checkManually += 1;
        return acc;
      },
      { total: 0, compliant: 0, nonCompliant: 0, checkManually: 0 }
    );

  const summary = { byApp: countBy(appRows), byInstance: countBy(instanceRows) };
  emit('done', { summary });
  return { instanceRows, appRows, summary };
}

export default {
  BATCH_SIZE,
  MAX_CONCURRENCY,
  REPORTING_ONLY_DEFAULT,
  SOURCE,
  AGENT_CONTEXT_NRQL,
  withRetry,
  runWithConcurrency,
  chunk,
  buildEntitySearchQuery,
  searchApmEntities,
  fetchAgentContext,
  fetchInstancesBatch,
  fetchInstances,
  findCollectorHost,
  rowsFromInstances,
  auditApm,
};
