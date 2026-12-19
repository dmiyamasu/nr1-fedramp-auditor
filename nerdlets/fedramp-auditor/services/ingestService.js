/**
 * ingestService.js
 *
 * Read-only "ingest coverage": which telemetry data types an account ingests
 * (from `NrConsumption`) and the FedRAMP gov endpoint each must use, so non-APM
 * data types aren't overlooked. Also lists reporting event types.
 */

import { NrqlQuery } from 'nr1';
import { endpointForUsageMetric } from '../constants/endpoints';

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
    NrqlQuery.query({ accountId, query: INGEST_NRQL }),
    NrqlQuery.query({ accountId, query: EVENT_TYPES_NRQL }).catch(() => null),
  ]);

  const facets = consResult?.data?.raw?.facets || [];
  let total = 0;
  const rows = facets
    .map((f) => {
      const metric = Array.isArray(f.name) ? f.name[0] : f.name;
      const gb = f.results && f.results[0] ? Number(f.results[0].sum) || 0 : 0;
      total += gb;
      const { category, endpoint } = endpointForUsageMetric(metric);
      return { metric, gb, category, endpoint };
    })
    .sort((a, b) => b.gb - a.gb);

  const rawTypes = typesResult?.data?.raw?.results;
  const eventTypes = (rawTypes && rawTypes[0] && rawTypes[0].eventTypes) || [];

  return { rows, total, eventTypes };
}

export default { INGEST_NRQL, EVENT_TYPES_NRQL, fetchIngestCoverage };
