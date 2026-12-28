/**
 * browserBeacon.js
 *
 * Decide which counts the Browser classifier should see.
 *
 * The DevTools snippet reports two kinds of evidence:
 *  - observed requests: beacons found in the page's resource-timing buffer.
 *    Strong, but can be missing on a quiet page or after the buffer fills.
 *  - configured beacons: the `beacon` / `errorBeacon` hosts in the agent's own
 *    config (NREUM.info). Always present once the agent loads.
 *
 * Observed requests win when there are any; otherwise the configured hosts are used.
 * Pure functions, no dependencies, so they are easy to test.
 */

const GOV_BEACON = /(^|\.)gov-bam\.nr-data\.net$/;

/** Reduce "https://bam.nr-data.net:443/x" or "bam.nr-data.net" to a bare lowercase host. */
export function beaconHost(value) {
  if (!value) return '';
  return String(value)
    .trim()
    .toLowerCase()
    .replace(/^[a-z]+:\/\//, '')
    .replace(/[:/].*$/, '');
}

export function isGovBeacon(value) {
  return GOV_BEACON.test(beaconHost(value));
}

/**
 * @param {{fedrampRequests?:number, nonFedrampRequests?:number, beacon?:string, errorBeacon?:string}} j
 * @returns {{fedrampRequests:number, nonFedrampRequests:number, basis:'observed requests'|'configured beacon'|'none'}}
 *   Counts to hand to the classifier, and what they are based on.
 */
export function effectiveCounts(j = {}) {
  const fedrampRequests = Number(j.fedrampRequests) || 0;
  const nonFedrampRequests = Number(j.nonFedrampRequests) || 0;
  if (fedrampRequests || nonFedrampRequests) {
    return { fedrampRequests, nonFedrampRequests, basis: 'observed requests' };
  }
  const hosts = [j.beacon, j.errorBeacon].map(beaconHost).filter(Boolean);
  if (hosts.length === 0) return { fedrampRequests: 0, nonFedrampRequests: 0, basis: 'none' };
  const anyNonGov = hosts.some((h) => !GOV_BEACON.test(h));
  return anyNonGov
    ? { fedrampRequests: 0, nonFedrampRequests: 1, basis: 'configured beacon' }
    : { fedrampRequests: 1, nonFedrampRequests: 0, basis: 'configured beacon' };
}
