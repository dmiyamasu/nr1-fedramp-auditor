import React, { useState } from 'react';
import PropTypes from 'prop-types';
import { Spinner, HeadingText } from 'nr1';
import { Badge } from './common';
import { COMPLIANCE_STATUS } from '../constants/endpoints';

const viaLabel = (v) =>
  v === 'ApplicationAgentContext' ? 'fedramp flag' : v === 'applicationInstancesV2' ? 'collector host' : v || '—';const signalOf = (r) =>
  r.source === 'ApplicationAgentContext' ? `fedramp=${r.fedramp}` : r.collectorHostSetting || '(unset)';

/** Read-only APM audit table (app rollup + per-instance). */
export default function ApmAuditTab({ loading, apm, accountName }) {
  const [view, setView] = useState('app');
  const [status, setStatus] = useState('ALL');
  const [q, setQ] = useState('');
  if (loading) return <Spinner />;

  const src = view === 'app' ? apm.appRows || [] : apm.instanceRows || [];
  const rows = src
    .filter((r) => status === 'ALL' || r.status === status)
    .filter((r) => !q || (r.appName || '').toLowerCase().includes(q.toLowerCase()));

  return (
    <div>
      <HeadingText type={HeadingText.TYPE.HEADING_3}>
        APM endpoint audit <span className="fra-pill">automated</span>
      </HeadingText>
      <div className="fra-note">
        Signal: the ApplicationAgentContext <code>fedramp</code> flag where an agent reports it
        (one NRQL per account); otherwise the collector host from <code>applicationInstancesV2</code>
        (<code>gov-collector.newrelic.com</code> is FedRAMP). An app is compliant only when every
        instance is.
      </div>

      <div className="fra-toolbar">
        <button
          className="fra-seg"
          onClick={() => setView('app')}
          style={{ fontWeight: view === 'app' ? 700 : 400 }}
        >
          By application
        </button>
        <button
          className="fra-seg"
          onClick={() => setView('inst')}
          style={{ fontWeight: view === 'inst' ? 700 : 400 }}
        >
          By instance
        </button>
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="ALL">All statuses</option>
          <option value={COMPLIANCE_STATUS.COMPLIANT}>Compliant</option>
          <option value={COMPLIANCE_STATUS.NON_COMPLIANT}>Non-compliant</option>
          <option value={COMPLIANCE_STATUS.CHECK_MANUALLY}>Check manually</option>
        </select>
        <input
          type="text"
          value={q}
          placeholder="Filter by app name…"
          onChange={(e) => setQ(e.target.value)}
        />
        <div className="fra-bar__spacer" />
        <span className="fra-muted">{rows.length} shown</span>
      </div>

      <table className="fra-table">
        <thead>
          {view === 'app' ? (
            <tr>
              <th>Application</th>
              <th>Account</th>
              <th>Language</th>
              <th>Instances</th>
              <th>Signal via</th>
              <th>Status</th>
            </tr>
          ) : (
            <tr>
              <th>Application</th>
              <th>Account</th>
              <th>Lang</th>
              <th>Instance</th>
              <th>Signal</th>
              <th>Via</th>
              <th>Status</th>
            </tr>
          )}
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={7} className="fra-muted" style={{ textAlign: 'center', padding: '24px' }}>
                {src.length === 0
                  ? 'No APM applications are reporting in the selected account(s).'
                  : 'No rows match the current filter.'}
              </td>
            </tr>
          )}
          {view === 'app'
            ? rows.map((r) => (
                <tr key={r.guid}>
                  <td>
                    <strong>{r.appName}</strong>
                  </td>
                  <td className="fra-muted">{accountName(r.accountId)}</td>
                  <td>{r.language}</td>
                  <td>{r.instanceCount}</td>
                  <td className="fra-muted">{viaLabel((r.source || '').split('+')[0])}</td>
                  <td>
                    <Badge status={r.status} />
                  </td>
                </tr>
              ))
            : rows.map((r, i) => (
                <tr key={`${r.guid}-${r.instanceId}-${i}`}>
                  <td>
                    <strong>{r.appName}</strong>
                  </td>
                  <td className="fra-muted">{accountName(r.accountId)}</td>
                  <td>{r.language}</td>
                  <td className="mono">{r.instanceHost}</td>
                  <td className="mono">{signalOf(r)}</td>
                  <td className="fra-muted">{viaLabel(r.source)}</td>
                  <td>
                    <Badge status={r.status} />
                  </td>
                </tr>
              ))}
        </tbody>
      </table>
    </div>
  );
}

ApmAuditTab.propTypes = {
  loading: PropTypes.bool,
  apm: PropTypes.object.isRequired,
  accountName: PropTypes.func.isRequired,
};
