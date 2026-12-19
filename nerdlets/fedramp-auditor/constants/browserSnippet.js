/**
 * browserSnippet.js
 *
 * Self-contained JavaScript the admin pastes into their browser's DevTools
 * console, on the live monitored site, to see whether the New Relic Browser
 * agent is beaconing to the FedRAMP endpoint (gov-bam.nr-data.net) or the
 * commercial one (bam.nr-data.net). It prints a JSON blob the admin pastes
 * back into the Browser tab to classify in-session.
 *
 * This string is only ever copied to the clipboard for the user to run
 * themselves; the Nerdpack never executes it and makes no external request.
 */

export const BROWSER_SNIPPET = `(function () {
  var info = (window.NREUM && NREUM.info) || (window.newrelic && newrelic.info) || {};
  var res = (performance.getEntriesByType('resource') || []).map(function (r) { return r.name; });
  var gov = res.filter(function (u) { return /gov-bam\\.nr-data\\.net/.test(u); });
  var commercial = res.filter(function (u) { return /(^|\\.)bam\\.nr-data\\.net/.test(u) && !/gov-bam/.test(u); });
  var out = {
    url: location.href,
    checkedAt: new Date().toISOString(),
    beacon: info.beacon || null,
    errorBeacon: info.errorBeacon || null,
    applicationID: info.applicationID || null,
    fedrampRequests: gov.length,
    nonFedrampRequests: commercial.length,
    status: commercial.length ? 'NON-COMPLIANT' : (gov.length ? 'COMPLIANT' : 'CHECK MANUALLY')
  };
  console.log(JSON.stringify(out, null, 2));
  return out;
})();`;

export default BROWSER_SNIPPET;
