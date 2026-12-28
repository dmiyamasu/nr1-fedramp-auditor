import React from 'react';
import PropTypes from 'prop-types';
import { Spinner, HeadingText } from 'nr1';
import { counts } from './common';

/** Read-only executive summary: KPI cards + APM instance compliance bar. */
export default function ExecutiveSummaryTab({ loading, apm, infra, browser, ingest, accountCount }) {
  if (loading) return <Spinner />;

  const appC = counts(apm.appRows);
  const instC = counts(apm.instanceRows);
  const infraN = (infra.rows || []).length;
  const browN = (browser.apps || []).length;
  const ingestTypes = (ingest.rows || []).length;
  const pct = (n) => (instC.total ? Math.round((n / instC.total) * 100) : 0);

  return (
    <div>
      <HeadingText type={HeadingText.TYPE.HEADING_3}>Executive compliance summary</HeadingText>
      <div className="fra-banner">
        APM is an automated check (the ApplicationAgentContext <code>fedramp</code> flag where an
        agent reports it, otherwise its collector host). Infrastructure &amp; Browser are guided / display-only. Ingest
        Coverage shows every data type and its required gov endpoint. This tool visualizes and
        exports — it never attests compliance on New Relic&apos;s behalf.
      </div>
      <div className="fra-cards">
        <div className="fra-card">
          <div className="fra-card__k">APM apps</div>
          <div className="fra-card__v">
            {appC.ok}/{appC.total}
          </div>
          <div className="fra-card__sub">
            {appC.bad} non-compliant · {appC.man} manual
          </div>
        </div>
        <div className="fra-card">
          <div className="fra-card__k">APM instances</div>
          <div className="fra-card__v">
            {instC.ok}
            <small>/{instC.total}</small>
          </div>
          <div className="fra-card__sub">per running process/pod</div>
        </div>
        <div className="fra-card">
          <div className="fra-card__k">Infra hosts</div>
          <div className="fra-card__v">{infraN}</div>
          <div className="fra-card__sub">verify in Inventory</div>
        </div>
        <div className="fra-card">
          <div className="fra-card__k">Browser apps</div>
          <div className="fra-card__v">{browN}</div>
          <div className="fra-card__sub">guided check</div>
        </div>
      </div>

      <HeadingText type={HeadingText.TYPE.HEADING_5}>APM instance compliance</HeadingText>
      <div className="fra-bar2">
        <span className="ok" style={{ width: `${pct(instC.ok)}%` }} />
        <span className="bad" style={{ width: `${pct(instC.bad)}%` }} />
        <span className="man" style={{ width: `${pct(instC.man)}%` }} />
      </div>
      <div className="fra-legend">
        <span>
          <i style={{ background: '#35c47f' }} />
          Compliant {instC.ok} ({pct(instC.ok)}%)
        </span>
        <span>
          <i style={{ background: '#e4697a' }} />
          Non-compliant {instC.bad} ({pct(instC.bad)}%)
        </span>
        <span>
          <i style={{ background: '#f0c34a' }} />
          Check manually {instC.man} ({pct(instC.man)}%)
        </span>
      </div>
      <div className="fra-note">
        Ingest coverage: {ingestTypes} data type(s) flowing across {accountCount} account(s). See
        the Ingest Coverage tab for the required gov endpoint per type.
      </div>
    </div>
  );
}

ExecutiveSummaryTab.propTypes = {
  loading: PropTypes.bool,
  apm: PropTypes.object.isRequired,
  infra: PropTypes.object.isRequired,
  browser: PropTypes.object.isRequired,
  ingest: PropTypes.object.isRequired,
  accountCount: PropTypes.number,
};
