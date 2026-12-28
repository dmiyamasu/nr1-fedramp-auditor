/**
 * FedRAMP endpoint constants and classification helpers.
 *
 * Source of truth for compliant vs. non-compliant New Relic ingest endpoints.
 * These values are embedded (not fetched) so the Nerdpack never makes an
 * external request to resolve them -- see the Zero External Egress constraint.
 *
 * Reference: New Relic FedRAMP-compliant endpoints documentation
 *   https://docs.newrelic.com/docs/security/security-privacy/compliance/fedramp-compliant-endpoints/
 *
 * Keep this file free of any runtime `fetch`/XHR. Constants only.
 */

export const COMPLIANCE_STATUS = Object.freeze({
  COMPLIANT: 'COMPLIANT',
  NON_COMPLIANT: 'NON-COMPLIANT',
  CHECK_MANUALLY: 'CHECK MANUALLY',
});

/**
 * Full commercial -> FedRAMP endpoint map (from the docs). Used for reference,
 * the Browser/Infra tabs, and display. APM + Browser + Infra are the Phase 1-4
 * scope; the rest are included so the evidence export is complete.
 */
export const ENDPOINT_MAP = Object.freeze([
  { commercial: 'collector.newrelic.com', fedramp: 'gov-collector.newrelic.com', purpose: 'APM agent ingest' },
  { commercial: 'bam.nr-data.net', fedramp: 'gov-bam.nr-data.net', purpose: 'Browser ingest' },
  { commercial: 'infra-api.newrelic.com', fedramp: 'gov-infra-api.newrelic.com', purpose: 'Infrastructure agent ingest' },
  { commercial: 'identity-api.newrelic.com', fedramp: 'gov-identity-api.newrelic.com', purpose: 'Infrastructure identity' },
  { commercial: 'infrastructure-command-api.newrelic.com', fedramp: 'gov-infrastructure-command-api.newrelic.com', purpose: 'Infrastructure command channel' },
  { commercial: 'log-api.newrelic.com', fedramp: 'gov-log-api.newrelic.com', purpose: 'Log API' },
  { commercial: 'metric-api.newrelic.com', fedramp: 'gov-metric-api.newrelic.com', purpose: 'Metric API' },
  { commercial: 'insights-collector.newrelic.com', fedramp: 'gov-insights-collector.newrelic.com', purpose: 'Event API ingest' },
  { commercial: 'trace-api.newrelic.com', fedramp: 'gov-trace-api.newrelic.com', purpose: 'Trace API ingest' },
  { commercial: 'otlp.nr-data.net', fedramp: 'gov-otlp.nr-data.net', purpose: 'OpenTelemetry ingest' },
  { commercial: 'aws-api.newrelic.com', fedramp: 'gov-aws-api.newrelic.com', purpose: 'AWS Metric Streams ingest' },
  { commercial: 'cloud-collector.newrelic.com', fedramp: 'gov-cloud-collector.newrelic.com', purpose: 'AWS VPC Flow Logs / RDS Enhanced' },
  { commercial: 'mobile-collector.newrelic.com', fedramp: 'gov-mobile-collector.newrelic.com', purpose: 'Mobile agent ingest' },
  { commercial: 'mobile-crash.newrelic.com', fedramp: 'gov-mobile-crash.newrelic.com', purpose: 'Mobile crash report ingest' },
]);

/* -------------------------------------------------------------------------- */
/* APM collector-host detection (validated against the reference utility)     */
/* -------------------------------------------------------------------------- */

export const APM = Object.freeze({
  GOV_COLLECTOR_HOST: 'gov-collector.newrelic.com', // compared case-insensitively
  COMMERCIAL_COLLECTOR_HOST: 'collector.newrelic.com',
  // Attribute keys (case-insensitive) that hold the collector host. Observed:
  //   newrelic.host             -> Python agentSettings, and Java/Node/Ruby/Go env
  //   newrelic.collector.host   -> .NET environmentAttributes
  // Checked in agentSettingsAttributes first, then environmentAttributes.
  COLLECTOR_HOST_KEYS: ['newrelic.host', 'newrelic.collector.host'],
  // A host of "", "none", or "null" means the agent uses its default (commercial)
  // endpoint -> NON-COMPLIANT.
  UNSET_VALUES: ['', 'none', 'null'],
  // Attribute keys (case-insensitive) that hold the browser beacon host the agent
  // was told to inject. Used only as a corroborating signal, never on its own.
  BEACON_HOST_KEYS: ['newrelic.beacon', 'newrelic.error_beacon'],
});

/**
 * Infrastructure agent endpoints. Compliance is signaled either by the
 * `fedramp: true` flag in newrelic-infra.yml (agent >= 1.15.0), or by explicit
 * gov-* endpoints (collector_url / identity_url / command_channel_url).
 */
export const INFRA = Object.freeze({
  FEDRAMP_FLAG: true,
  COMPLIANT_HOSTS: [
    'gov-infra-api.newrelic.com',
    'gov-identity-api.newrelic.com',
    'gov-infrastructure-command-api.newrelic.com',
  ],
  UI_INVENTORY_PATH: 'metadata/agent_config/infrastructure/fedramp',
  CONFIG_FILE_PATHS: [
    '/etc/newrelic-infra.yml',
    'C:\\Program Files\\New Relic\\newrelic-infra\\newrelic-infra.yml',
  ],
});

/**
 * Browser agent (RUM) beacon endpoints. Detected client-side in the end user's
 * browser via the DevTools snippet (see browserSnippet.js), then attested.
 */
export const BROWSER = Object.freeze({
  COMPLIANT_HOSTS: ['gov-bam.nr-data.net'],
  NON_COMPLIANT_HOSTS: ['bam.nr-data.net'],
});

/**
 * Ingest coverage map: NrConsumption `usageMetric` facet value -> human data
 * category + the FedRAMP gov endpoint that data type must ship to.
 *
 * Facet labels verified against a live FedRAMP account (SHOW via
 * `FROM NrConsumption SELECT sum(GigabytesIngested) FACET usageMetric`).
 * Used by the Ingest Coverage tab to confirm every ingested data type is in
 * scope and annotate the required gov endpoint. Unknown facets -> review.
 */
export const INGEST_USAGE_METRIC_MAP = Object.freeze({
  ApmEventsBytes: { category: 'APM', endpoint: 'gov-collector.newrelic.com' },
  InfraHostBytes: { category: 'Infrastructure — hosts', endpoint: 'gov-infra-api.newrelic.com' },
  InfraProcessBytes: { category: 'Infrastructure — processes', endpoint: 'gov-infra-api.newrelic.com' },
  InfraIntegrationBytes: { category: 'Infrastructure — on-host integrations', endpoint: 'gov-infra-api.newrelic.com' },
  LoggingBytes: { category: 'Logs', endpoint: 'gov-log-api.newrelic.com' },
  MetricsBytes: { category: 'Metrics (Metric API / dimensional)', endpoint: 'gov-metric-api.newrelic.com' },
  TracingBytes: { category: 'Distributed tracing', endpoint: 'gov-trace-api.newrelic.com / gov-otlp.nr-data.net' },
  BrowserEventsBytes: { category: 'Browser (RUM)', endpoint: 'gov-bam.nr-data.net' },
  CustomEventsBytes: { category: 'Custom events (Event API)', endpoint: 'gov-insights-collector.newrelic.com' },
  MobileEventsBytes: { category: 'Mobile', endpoint: 'gov-mobile-collector.newrelic.com' },
});

export function endpointForUsageMetric(metric) {
  return INGEST_USAGE_METRIC_MAP[metric] || { category: metric, endpoint: '— review manually' };
}

/* -------------------------------------------------------------------------- */
/* Classification helpers                                                     */
/* -------------------------------------------------------------------------- */

/**
 * Normalize a raw host value: lowercase, strip scheme, path and port.
 * 'https://Gov-Collector.newrelic.com:443/' -> 'gov-collector.newrelic.com'
 */
export function normalizeHost(value) {
  let host = (value || '').trim().toLowerCase();
  if (host.includes('://')) host = host.split('://', 2)[1];
  host = host.split('/', 1)[0];
  host = host.split(':', 1)[0];
  return host;
}

/**
 * True when an ApplicationAgentContext `fedramp` value is an actual true/false.
 * A null or missing value means the event did not carry the attribute.
 */
export function hasFedrampFlag(value) {
  if (value === true || value === false || value === 1 || value === 0) return true;
  return /^(true|false)$/i.test(String(value));
}

/**
 * Classify an APM instance from the `fedramp` boolean reported on the
 * ApplicationAgentContext event.
 *
 * Checked on 2026-12-28: the attribute exists on one FedRAMP-marked account's
 * events but not on a commercial account or a second FedRAMP-marked account.
 * It is only used when a row actually carries a true/false value (see
 * hasFedrampFlag); otherwise the collector host decides.
 *
 * NOTE: ApplicationAgentContext's `host` attribute is the application's own
 * hostname, NOT the collector endpoint, so it is NOT used for compliance here —
 * the `fedramp` boolean is the signal. ApplicationAgentContext is APM-only.
 * Never surface the event's `licenseKey` attribute.
 *
 * @param {boolean|number|string|null} fedramp
 * @returns {{status:string, reason:string}}
 */
export function classifyApmFedrampFlag(fedramp) {
  const truthy = fedramp === true || fedramp === 1 || /^true$/i.test(String(fedramp));
  const falsy = fedramp === false || fedramp === 0 || /^false$/i.test(String(fedramp));
  if (truthy) {
    return { status: COMPLIANCE_STATUS.COMPLIANT, reason: 'Agent reports fedramp=true (FedRAMP endpoint).' };
  }
  if (falsy) {
    return {
      status: COMPLIANCE_STATUS.NON_COMPLIANT,
      reason: 'Agent reports fedramp=false (reporting to the commercial endpoint).',
    };
  }
  return {
    status: COMPLIANCE_STATUS.CHECK_MANUALLY,
    reason: 'Agent did not report a fedramp flag; verify via agent settings or config.',
  };
}

/**
 * Classify a single APM instance's collector host value.
 * Mirrors the reference utility exactly.
 *
 * A commercial (or unset) collector host normally means NON-COMPLIANT. The one
 * exception: when the same instance also reports a FedRAMP browser beacon host,
 * the signals conflict, so the result is CHECK MANUALLY with a "Review" reason
 * instead of a hard verdict. The conflict is not yet confirmed with a FedRAMP
 * subject-matter expert, so the tool does not assert non-compliance on it.
 *
 * @param {string|null} rawValue    Raw collector host, or null if not reported.
 * @param {string|null} [beaconValue] Raw browser beacon host, if the instance reports one.
 * @returns {{status:string, reason:string}}
 */
export function classifyApmCollectorHost(rawValue, beaconValue = null) {
  if (rawValue === null || rawValue === undefined) {
    return {
      status: COMPLIANCE_STATUS.CHECK_MANUALLY,
      reason:
        'This agent does not report its collector host to New Relic; check the agent ' +
        'config file, system properties, or environment variables manually.',
    };
  }

  const host = normalizeHost(rawValue);
  const beacon = normalizeHost(beaconValue);
  const govBeacon = BROWSER.COMPLIANT_HOSTS.includes(beacon);
  if (host !== APM.GOV_COLLECTOR_HOST && govBeacon) {
    return {
      status: COMPLIANCE_STATUS.CHECK_MANUALLY,
      reason:
        `Review: collector host is '${rawValue}' (not ${APM.GOV_COLLECTOR_HOST}) but this agent also ` +
        `reports the FedRAMP browser beacon ${beacon}. Verify the agent's configured endpoint ` +
        'against the FedRAMP endpoint documentation.',
    };
  }
  if (APM.UNSET_VALUES.includes(host)) {
    return {
      status: COMPLIANCE_STATUS.NON_COMPLIANT,
      reason: `Collector host is not set ('${rawValue}'); agent uses the default commercial endpoint.`,
    };
  }
  if (host === APM.GOV_COLLECTOR_HOST) {
    return {
      status: COMPLIANCE_STATUS.COMPLIANT,
      reason: `Collector host is ${APM.GOV_COLLECTOR_HOST}.`,
    };
  }
  return {
    status: COMPLIANCE_STATUS.NON_COMPLIANT,
    reason: `Collector host '${rawValue}' is not ${APM.GOV_COLLECTOR_HOST}.`,
  };
}

/**
 * Roll per-instance statuses up to one app-level status. An application is
 * COMPLIANT only when every instance is COMPLIANT (and there is at least one).
 *
 * @param {string[]} instanceStatuses
 * @returns {string} one of COMPLIANCE_STATUS
 */
export function rollUpAppStatus(instanceStatuses) {
  if (!instanceStatuses || instanceStatuses.length === 0) return COMPLIANCE_STATUS.CHECK_MANUALLY;
  if (instanceStatuses.includes(COMPLIANCE_STATUS.NON_COMPLIANT)) return COMPLIANCE_STATUS.NON_COMPLIANT;
  if (instanceStatuses.includes(COMPLIANCE_STATUS.CHECK_MANUALLY)) return COMPLIANCE_STATUS.CHECK_MANUALLY;
  return COMPLIANCE_STATUS.COMPLIANT;
}

/**
 * Classify a Browser app from the DevTools attestation JSON the admin pastes back.
 */
export function classifyBrowser({ fedrampRequests = 0, nonFedrampRequests = 0 } = {}) {
  if (nonFedrampRequests > 0) return COMPLIANCE_STATUS.NON_COMPLIANT;
  if (fedrampRequests > 0) return COMPLIANCE_STATUS.COMPLIANT;
  return COMPLIANCE_STATUS.CHECK_MANUALLY;
}
