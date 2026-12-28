import React from 'react';
import PropTypes from 'prop-types';
import { COMPLIANCE_STATUS } from '../constants/endpoints';

const TONE_STYLE = {
  ok: { background: '#e6f6ee', borderColor: '#9bddbd', color: '#0a6f46' },
  man: { background: '#fff6e0', borderColor: '#f0d79a', color: '#7a5a00' },
  bad: { background: '#fdecec', borderColor: '#f3b0b0', color: '#8a1f1f' },
  info: { background: '#eef4fb', borderColor: '#c7dcf2', color: '#244b6b' },
};

/**
 * Top-of-app FedRAMP readiness banner. Leads with the authoritative entitlement
 * signal (NerdGraph `fedramp` entitlement), backed by data heuristics (APM
 * flags or collector hosts + whether any telemetry is reporting). Read-only and advisory —
 * it never changes or grants the entitlement.
 */
export default function ReadinessBanner({ loading, entitlement, apm, ingest }) {
  if (loading) {
    return (
      <div className="fra-readiness" style={{ ...TONE_STYLE.info }}>
        Checking FedRAMP readiness…
      </div>
    );
  }
  if (!entitlement || !entitlement.checked) return null;

  const { entitled, capableOnly } = entitlement;
  const govInstances = (apm.instanceRows || []).filter((r) => r.status === COMPLIANCE_STATUS.COMPLIANT).length;
  const commercialInstances = (apm.instanceRows || []).filter(
    (r) => r.status === COMPLIANCE_STATUS.NON_COMPLIANT
  ).length;
  const anyTelemetry =
    (ingest.total || 0) > 0 || (ingest.eventTypes || []).length > 0 || (apm.instanceRows || []).length > 0;

  let tone;
  let title;
  let detail;
  if (entitled.length) {
    tone = 'ok';
    title = `✓ FedRAMP entitlement detected on ${entitled.length} selected account(s).`;
    detail =
      'These accounts are provisioned for FedRAMP (gov) ingest. Use the tabs to confirm each agent and data type is reporting to its gov-* endpoint.';
  } else if (capableOnly.length) {
    tone = 'man';
    title = 'FedRAMP-capable, but the FedRAMP entitlement is not enabled here.';
    detail =
      'The selected account(s) can be provisioned for FedRAMP but currently are not. Contact your New Relic account team to enable the FedRAMP entitlement before relying on this audit.';
  } else {
    tone = 'bad';
    title = 'No FedRAMP entitlement on the selected account(s).';
    detail =
      'This tool is intended for FedRAMP-entitled accounts. Results here reflect a commercial account and may not be meaningful for a FedRAMP review — double-check you are in the right account.';
  }

  const telem = anyTelemetry
    ? ''
    : ' No telemetry is reporting in the last 7 days, so there may be nothing to audit.';

  return (
    <div className="fra-readiness" style={{ ...TONE_STYLE[tone] }}>
      <div style={{ fontWeight: 700 }}>{title}</div>
      <div style={{ marginTop: 2 }}>
        {detail}
        {telem}
      </div>
      {(govInstances > 0 || commercialInstances > 0) && (
        <div style={{ marginTop: 4, fontSize: 12, opacity: 0.85 }}>
          APM signal: {govInstances} instance(s) classified compliant; {commercialInstances} flagged
          non-compliant.
        </div>
      )}
      <div className="fra-muted" style={{ marginTop: 4, fontSize: 12 }}>
        Authoritative signal is the account&apos;s <code>fedramp</code> entitlement (read via NerdGraph). This tool
        reads it — it does not grant, change, or attest it.
      </div>
    </div>
  );
}

ReadinessBanner.propTypes = {
  loading: PropTypes.bool,
  entitlement: PropTypes.object,
  apm: PropTypes.object,
  ingest: PropTypes.object,
};
