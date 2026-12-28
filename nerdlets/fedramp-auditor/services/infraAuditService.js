/**
 * infraAuditService.js
 *
 * Lists Infrastructure hosts per account from `SystemSample` (read-only). The
 * FedRAMP signal for Infra (the `fedramp: true` flag / gov-* endpoints) is NOT
 * a queryable per-host attribute, so every host is returned as CHECK MANUALLY
 * with an entity GUID for a one-click Inventory deep-link — the UI guides the
 * reviewer to confirm in Infrastructure → Inventory. No writes, no attestation.
 */

import { NrqlQuery } from 'nr1';
import { COMPLIANCE_STATUS } from '../constants/endpoints';
import { assertNoNrqlError, facetName, rawFacets, rawValue } from '../utils/nrqlRaw';

export const INFRA_NRQL =
  'FROM SystemSample' +
  " SELECT latest(agentVersion) AS agentVersion, latest(operatingSystem) AS os," +
  ' latest(entityGuid) AS entityGuid' +
  ' FACET hostname SINCE 1 day ago LIMIT MAX';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function queryAccount(accountId) {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const result = await NrqlQuery.query({
        accountIds: [accountId],
        query: INFRA_NRQL,
        formatType: NrqlQuery.FORMAT_TYPE.RAW,
      });
      assertNoNrqlError(result);
      return rawFacets(result).map((f) => {
        const r = f.results || [];
        return {
          accountId,
          hostname: facetName(f),
          agentVersion: rawValue(r[0], 'agentVersion', 'latest'),
          os: rawValue(r[1], 'os', 'latest'),
          entityGuid: rawValue(r[2], 'entityGuid', 'latest'),
          status: COMPLIANCE_STATUS.CHECK_MANUALLY,
          reason:
            'Infrastructure FedRAMP config is not a queryable per-host attribute — ' +
            'verify fedramp: true (or gov-* endpoints) in Inventory / newrelic-infra.yml.',
        };
      });
    } catch (e) {
      if (!/\b(429|5\d\d|timeout|rate limit)\b/i.test(e.message || '') || attempt === 3) throw e;
      await sleep(500 * 2 ** attempt);
    }
  }
  return [];
}

/**
 * @param {object} args
 * @param {number[]} args.accountIds
 * @returns {Promise<{rows:Array}>}
 */
export async function auditInfra({ accountIds = [] } = {}) {
  const rows = [];
  for (const accountId of accountIds.map(Number).filter(Boolean)) {
    // eslint-disable-next-line no-await-in-loop
    rows.push(...(await queryAccount(accountId)));
  }
  return { rows };
}

export default { INFRA_NRQL, auditInfra };
