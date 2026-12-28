/**
 * browserAuditService.js
 *
 * Lists Browser (RUM) apps per account via entitySearch (read-only). The actual
 * beacon endpoint is only observable in the end user's browser, so compliance is
 * a guided DevTools check: the admin runs the console snippet on the live site
 * and pastes the JSON back, which `classifyBrowserJson` grades in-session. The
 * Nerdpack saves nothing.
 */

import { NerdGraphQuery } from 'nr1';
import { classifyBrowser } from '../constants/endpoints';
import { effectiveCounts } from '../utils/browserBeacon';

const BROWSER_SEARCH_QUERY = `
  query ($cursor: String, $query: String!) {
    actor {
      entitySearch(query: $query) {
        results(cursor: $cursor) {
          nextCursor
          entities { guid name accountId reporting }
        }
      }
    }
  }
`;

export function buildBrowserSearchQuery(accountIds) {
  let q = "domain = 'BROWSER' AND type = 'APPLICATION'";
  if (Array.isArray(accountIds) && accountIds.length) {
    q += ` AND accountId IN (${accountIds.map((id) => Number(id)).join(', ')})`;
  }
  return q;
}

/**
 * @returns {Promise<{apps:Array<{guid,name,accountId,reporting}>}>}
 */
export async function auditBrowser({ accountIds } = {}) {
  const query = buildBrowserSearchQuery(accountIds);
  const apps = [];
  let cursor = null;
  do {
    // eslint-disable-next-line no-await-in-loop
    const result = await NerdGraphQuery.query({ query: BROWSER_SEARCH_QUERY, variables: { cursor, query } });
    if (result?.errors?.length) throw new Error(result.errors.map((e) => e.message).join('; '));
    const results = result?.data?.actor?.entitySearch?.results;
    for (const e of (results && results.entities) || []) if (e && e.guid) apps.push(e);
    cursor = (results && results.nextCursor) || null;
  } while (cursor);
  return { apps };
}

/**
 * Grade a DevTools snippet JSON blob the admin pasted back. In-session only.
 * @param {string|object} input
 * @returns {{ok:boolean, error?:string, result?:object}}
 */
export function classifyBrowserJson(input) {
  let j = input;
  if (typeof input === 'string') {
    try {
      j = JSON.parse(input);
    } catch (e) {
      return { ok: false, error: 'Invalid JSON.' };
    }
  }
  const fedrampRequests = Number(j.fedrampRequests) || 0;
  const nonFedrampRequests = Number(j.nonFedrampRequests) || 0;
  // Observed requests decide when there are any; otherwise the agent's configured beacon hosts do.
  const evidence = effectiveCounts({ ...j, fedrampRequests, nonFedrampRequests });
  const status = classifyBrowser({
    fedrampRequests: evidence.fedrampRequests,
    nonFedrampRequests: evidence.nonFedrampRequests,
  });
  return {
    ok: true,
    result: {
      url: j.url || '',
      checkedAt: j.checkedAt || new Date().toISOString(),
      beacon: j.beacon || null,
      errorBeacon: j.errorBeacon || null,
      applicationID: j.applicationID || null,
      fedrampRequests,
      nonFedrampRequests,
      basis: evidence.basis,
      status,
    },
  };
}

export default { buildBrowserSearchQuery, auditBrowser, classifyBrowserJson };
