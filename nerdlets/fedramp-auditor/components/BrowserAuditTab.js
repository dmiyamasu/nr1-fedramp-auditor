import React, { useState } from 'react';
import PropTypes from 'prop-types';
import { Spinner, HeadingText, Button } from 'nr1';
import { Badge, copy } from './common';
import { BROWSER_SNIPPET } from '../constants/browserSnippet';
import { classifyBrowserJson } from '../services/browserAuditService';

/** Read-only, guided Browser check: copy snippet, paste JSON, classify in-session. */
export default function BrowserAuditTab({ loading, browser, accountName }) {
  const [idx, setIdx] = useState(0);
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const [results, setResults] = useState({});
  const [copied, setCopied] = useState('');
  if (loading) return <Spinner />;

  const apps = browser.apps || [];
  const classify = () => {
    setErr('');
    const out = classifyBrowserJson(text);
    if (!out.ok) {
      setErr(out.error);
      return;
    }
    const app = apps[idx];
    if (!app) return;
    setResults((r) => ({ ...r, [app.guid]: out.result }));
  };

  return (
    <div>
      <HeadingText type={HeadingText.TYPE.HEADING_3}>
        Browser agent audit <span className="fra-pill">read-only · guided</span>
      </HeadingText>
      <div className="fra-note">
        Browser beacons are only observable in the end user&apos;s browser, so this is a guided
        check. Run the snippet in DevTools on the live site and paste the JSON back to classify it{' '}
        <strong>in-session</strong>. Results appear below and are included in Export — nothing is
        saved to New Relic.
      </div>

      <div className="fra-toolbar">
        <Button
          type={Button.TYPE.NORMAL}
          onClick={() => copy(BROWSER_SNIPPET).then((ok) => setCopied(ok ? 'ok' : 'blocked'))}
        >
          Copy console snippet
        </Button>
        {copied === 'ok' && (
          <span className="fra-muted">Copied — paste into the live site&apos;s DevTools console.</span>
        )}
        {copied === 'blocked' && (
          <span className="fra-muted">Copy blocked by the platform — select the snippet below and press ⌘/Ctrl+C.</span>
        )}
      </div>
      <pre className="fra-pre" style={{ maxHeight: 160 }}>
        {BROWSER_SNIPPET}
      </pre>

      <div className="fra-toolbar">
        <select value={idx} onChange={(e) => setIdx(Number(e.target.value))}>
          {apps.map((a, i) => (
            <option key={a.guid} value={i}>
              {a.name}
            </option>
          ))}
        </select>
        <Button type={Button.TYPE.NORMAL} onClick={classify}>
          Classify
        </Button>
        {err && <span style={{ color: '#a11' }}>{err}</span>}
      </div>
      <textarea
        className="fra-pre"
        style={{ width: '100%', minHeight: 110 }}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder='{"fedrampRequests":3,"nonFedrampRequests":0, ...}'
      />

      <table className="fra-table">
        <thead>
          <tr>
            <th>Browser app</th>
            <th>Account</th>
            <th>Result (this session)</th>
            <th>Requests seen</th>
          </tr>
        </thead>
        <tbody>
          {apps.length === 0 && (
            <tr>
              <td colSpan={4} className="fra-muted" style={{ textAlign: 'center', padding: '24px' }}>
                No Browser apps in the selected account(s).
              </td>
            </tr>
          )}
          {apps.map((a) => {
            const res = results[a.guid];
            return (
              <tr key={a.guid}>
                <td>
                  <strong>{a.name}</strong>
                </td>
                <td className="fra-muted">{accountName(a.accountId)}</td>
                <td>{res ? <Badge status={res.status} /> : <span className="fra-muted">Not checked</span>}</td>
                <td className="fra-muted">
                  {res ? (
                    <>
                      {`gov: ${res.fedrampRequests} · commercial: ${res.nonFedrampRequests}`}
                      <div style={{ fontSize: 11 }}>
                        {res.basis === 'configured beacon'
                          ? `Based on configured beacon: ${res.beacon || 'none'}`
                          : res.basis === 'none'
                          ? 'No beacon found on this page'
                          : 'Based on observed requests'}
                      </div>
                    </>
                  ) : (
                    '—'
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

BrowserAuditTab.propTypes = {
  loading: PropTypes.bool,
  browser: PropTypes.object.isRequired,
  accountName: PropTypes.func.isRequired,
};
