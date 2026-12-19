import React, { useState } from 'react';
import PropTypes from 'prop-types';
import { Spinner, HeadingText, Button } from 'nr1';
import { copy } from './common';
import { INGEST_NRQL, EVENT_TYPES_NRQL } from '../services/ingestService';

/** Read-only ingest coverage: data types → required gov endpoint, + the queries. */
export default function IngestCoverageTab({ loading, ingest, accountCount }) {
  const [copyMsg, setCopyMsg] = useState('');
  if (loading) return <Spinner />;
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
            <th>GB (7d)</th>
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
              <td className="mono">{r.gb.toFixed(2)}</td>
              <td className="mono">{total ? ((r.gb / total) * 100).toFixed(1) : '0.0'}%</td>
              <td className="mono">{r.endpoint}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="fra-note">
        Total {total.toFixed(1)} GB over 7 days across {accountCount} account(s).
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
    </div>
  );
}

IngestCoverageTab.propTypes = {
  loading: PropTypes.bool,
  ingest: PropTypes.object.isRequired,
  accountCount: PropTypes.number,
};
