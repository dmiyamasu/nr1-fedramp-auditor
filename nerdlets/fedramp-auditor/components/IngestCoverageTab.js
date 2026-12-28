import React, { useState } from 'react';
import PropTypes from 'prop-types';
import { Spinner, HeadingText, Button } from 'nr1';
import { copy } from './common';
import { INGEST_NRQL, EVENT_TYPES_NRQL } from '../services/ingestService';
import { parseIngestRoutingCsv } from '../utils/csvParser';
import { triggerDownload } from '../utils/exportUtils';

/** Human-readable volume: small accounts ingest MB, not GB, so "0.00 GB" would hide real data. */
export function formatVolume(gb) {
  const n = Number(gb) || 0;
  if (n <= 0) return '0';
  if (n >= 0.01) return `${n.toFixed(2)} GB`;
  const mb = n * 1000;
  if (mb >= 0.1) return `${mb.toFixed(1)} MB`;
  return `${(mb * 1000).toFixed(0)} KB`;
}

/** Read-only ingest coverage: data types → required gov endpoint, + the queries. */
export default function IngestCoverageTab({ loading, ingest, accountCount, ingestSnapshot, onIngestSnapshot }) {
  const [copyMsg, setCopyMsg] = useState('');
  if (loading) return <Spinner />;
  const snap = ingestSnapshot;
  const onFile = (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = parseIngestRoutingCsv(String(reader.result));
      if (onIngestSnapshot) onIngestSnapshot({ filename: f.name, loadedAt: new Date().toISOString(), ...res });
    };
    reader.readAsText(f);
  };
  const dlTemplate = () =>
    triggerDownload(
      'ingest-routing-template.csv',
      'account_id,request_type,percent_non_gov,percent_gov,snapshot_date,notes\n1234567,APM,0,100,2026-12-22,example\n',
      'text/csv;charset=utf-8'
    );
  const rows = ingest.rows || [];
  const total = ingest.total || 0;

  return (
    <div>
      <HeadingText type={HeadingText.TYPE.HEADING_3}>
        Ingest Coverage &amp; Account Routing <span className="fra-pill">live · read-only</span>
      </HeadingText>
      <div className="fra-note">
        What telemetry the selected account(s) ingest and the FedRAMP endpoint each type must use —
        so non-APM data (Logs, Metrics, Traces/OTLP, Browser, Infra) isn&apos;t overlooked.
      </div>
      <div className="fra-banner">
        Account-level FedRAMP routing status is not customer-queryable. A FedRAMP account reaches New
        Relic via the gov API; this tool visualizes and exports — it never marks or saves a
        compliance status.
      </div>

      <table className="fra-table">
        <thead>
          <tr>
            <th>Data type</th>
            <th>Volume (7d)</th>
            <th>% of ingest</th>
            <th>Required FedRAMP endpoint</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={4} className="fra-muted" style={{ textAlign: 'center', padding: '24px' }}>
                No NrConsumption data for the selected account(s).
              </td>
            </tr>
          )}
          {rows.map((r) => (
            <tr key={r.metric}>
              <td>
                {r.category}
                <div className="fra-muted" style={{ fontSize: 11 }}>
                  {r.metric}
                </div>
              </td>
              <td className="mono">{formatVolume(r.gb)}</td>
              <td className="mono">{total ? ((r.gb / total) * 100).toFixed(1) : '0.0'}%</td>
              <td className="mono">{r.endpoint}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="fra-note">
        Total {formatVolume(total)} over 7 days across {accountCount} account(s).
      </div>

      <details className="fra-details">
        <summary>How this is measured (NRQL)</summary>
        <div className="fra-note" style={{ marginTop: 0 }}>
          The table above is computed live from these queries — shown here for transparency and for pasting into Query Builder.
        </div>
        <pre className="fra-pre">{EVENT_TYPES_NRQL}</pre>
        <pre className="fra-pre">{INGEST_NRQL}</pre>
        <div className="fra-toolbar">
          <Button
            type={Button.TYPE.NORMAL}
            onClick={() => copy(EVENT_TYPES_NRQL).then((ok) => setCopyMsg(ok ? 'Event-types query copied.' : 'Copy blocked — select the query above and ⌘/Ctrl+C.'))}
          >
            Copy event-types query
          </Button>
          <Button
            type={Button.TYPE.NORMAL}
            onClick={() => copy(INGEST_NRQL).then((ok) => setCopyMsg(ok ? 'Ingest query copied.' : 'Copy blocked — select the query above and ⌘/Ctrl+C.'))}
          >
            Copy ingest query
          </Button>
          {copyMsg && <span className="fra-muted">{copyMsg}</span>}
        </div>
      </details>

      <details className="fra-details">
        <summary>Import account-team ingest-routing snapshot (CSV)</summary>
        <div className="fra-note" style={{ marginTop: 0 }}>
          The gov-vs-commercial split per data type lives only in New Relic&apos;s internal ingest-routing
          telemetry, so it isn&apos;t customer-queryable. Your New Relic account team can export it and share it
          out of band; upload that CSV here to view it alongside the live data and include it in the exported
          evidence. It is parsed in your browser and <strong>not saved</strong> — a point-in-time snapshot supplied
          by your account team, not a self-serve query.
        </div>
        <div className="fra-toolbar">
          <label className="fra-file">
            <input type="file" accept=".csv,text/csv" onChange={onFile} style={{ display: 'none' }} />
            <Button type={Button.TYPE.NORMAL}>Choose CSV…</Button>
          </label>
          <Button type={Button.TYPE.NORMAL} onClick={dlTemplate}>
            Download template
          </Button>
          {snap && snap.filename && (
            <span className="fra-muted">
              {snap.filename} — {snap.rowCount} row(s)
            </span>
          )}
        </div>
        {snap && snap.errors && snap.errors.length > 0 && (
          <div className="fra-note" style={{ color: '#a11' }}>
            {snap.errors.map((e, i) => (
              <div key={i}>
                {e.row ? `Row ${e.row}: ` : ''}
                {e.message}
              </div>
            ))}
          </div>
        )}
        {snap && snap.rows && snap.rows.length > 0 && (
          <table className="fra-table" style={{ marginTop: 8 }}>
            <thead>
              <tr>
                <th>Account</th>
                <th>Request type</th>
                <th>% non-gov</th>
                <th>% gov</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {snap.rows.slice(0, 200).map((r, i) => (
                <tr key={i}>
                  <td className="mono">{r.account_id}</td>
                  <td>{r.request_type || ''}</td>
                  <td className="mono" style={{ color: Number(r.percent_non_gov) > 0 ? '#a11' : '#0a6f46' }}>
                    {r.percent_non_gov}
                  </td>
                  <td className="mono">{r.percent_gov}</td>
                  <td className="fra-muted">{r.notes || ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </details>
    </div>
  );
}

IngestCoverageTab.propTypes = {
  loading: PropTypes.bool,
  ingest: PropTypes.object.isRequired,
  accountCount: PropTypes.number,
  ingestSnapshot: PropTypes.object,
  onIngestSnapshot: PropTypes.func,
};
