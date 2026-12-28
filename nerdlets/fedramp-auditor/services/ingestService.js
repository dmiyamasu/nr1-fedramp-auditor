/**
 * ingestService.js
 *
 * Read-only "ingest coverage": which telemetry data types an account ingests
 * (from `NrConsumption`) and the FedRAMP gov endpoint each must use, so non-APM
 * data types aren't overlooked. Also lists reporting event types.
 */

import { NrqlQuery } from 'nr1';
import { endpointForUsageMetric } from '../constants/endpoints';
import { assertNoNrqlError, facetName, rawFacets, rawFirstResult, rawValue } from '../utils/nrqlRaw';

export const INGEST_NRQL =
  "FROM NrConsumption SELECT sum(GigabytesIngested) AS 'gb' FACET usageMetric SINCE 1 week ago LIMIT MAX";
export const EVENT_TYPES_NRQL = 'SHOW EVENT TYPES SINCE 1 day ago';

/**
 * @param {object} args
 * @param {number} args.accountId
 * @returns {Promise<{rows:Array, total:number, eventTypes:string[]}>}
 */
export async function fetchIngestCoverage({ accountId }) {
  const [consResult, typesResult] = await Promise.all([
    NrqlQuery.query({ accountIds: [accountId], query: INGEST_NRQL, formatType: NrqlQuery.FORMAT_TYPE.RAW }),
    NrqlQuery.query({
      accountIds: [accountId],
      query: EVENT_TYPES_NRQL,
      formatType: NrqlQuery.FORMAT_TYPE.RAW,
    }).catch(() => null),
  ]);
  assertNoNrqlError(consResult);

  let total = 0;
  const rows = rawFacets(consResult)
    .map((f) => {
      const metric = facetName(f);
      const gb = Number(rawValue(f.results && f.results[0], 'gb', 'sum')) || 0;
      total += gb;
      const { category, endpoint } = endpointForUsageMetric(metric);
      return { metric, gb, category, endpoint };
    })
    .sort((a, b) => b.gb - a.gb);

  const typesRow = typesResult && !typesResult.error ? rawFirstResult(typesResult) : null;
  const eventTypes = (typesRow && typesRow.eventTypes) || [];

  return { rows, total, eventTypes };
}

export default { INGEST_NRQL, EVENT_TYPES_NRQL, fetchIngestCoverage };
