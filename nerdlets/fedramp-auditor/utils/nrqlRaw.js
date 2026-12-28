/**
 * nrqlRaw.js
 *
 * Helpers for NRQL results fetched with `NrqlQuery.FORMAT_TYPE.RAW`, where
 * `result.data` is the raw NRDB response: `{ facets: [{ name, results: [...] }], results: [...] }`.
 * No `nr1` import, so these are easy to unit test.
 */

/** Facet array from a raw NRQL result (empty when there is none). */
export function rawFacets(result) {
  const facets = result && result.data && result.data.facets;
  return Array.isArray(facets) ? facets : [];
}

/** First row-object of a non-faceted raw result (for example `SHOW EVENT TYPES`). */
export function rawFirstResult(result) {
  const rows = result && result.data && result.data.results;
  return Array.isArray(rows) && rows[0] ? rows[0] : null;
}

/**
 * Value of one selected function in a raw result object. NRDB keys the value by the
 * alias when `AS` is used, otherwise by the function name (`latest`, `sum`, ...).
 * Tries each preferred key in order, then falls back to the object's only value.
 */
export function rawValue(obj, ...keys) {
  if (!obj || typeof obj !== 'object') return null;
  for (const k of keys) {
    if (obj[k] !== undefined) return obj[k];
  }
  const values = Object.values(obj);
  return values.length ? values[0] : null;
}

/** Throw if an `NrqlQuery.query` result carries an error (the SDK returns errors instead of throwing). */
export function assertNoNrqlError(result) {
  if (result && result.error) {
    const e = result.error;
    throw new Error((e && e.message) || String(e));
  }
}

/** Facet name as a string (single FACET gives a string, multiple give an array). */
export function facetName(f) {
  return Array.isArray(f && f.name) ? f.name[0] : f && f.name;
}
