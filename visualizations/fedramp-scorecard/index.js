import React from 'react';
import PropTypes from 'prop-types';
import { NerdGraphQuery, Spinner, HeadingText, BlockText } from 'nr1';

import './styles.scss';

/**
 * FedRAMP Compliance Scorecard — a compact, dashboard-pinnable card summarizing
 * one account's FedRAMP posture. Read-only; one NerdGraph round trip covering:
 *   - the authoritative `fedramp` account entitlement,
 *   - APM apps by the ApplicationAgentContext `fedramp` flag, where agents report it,
 *   - ingested data-type count + volume (NrConsumption).
 * It visualizes; it never changes or attests compliance. Not every account's agents
 * report the flag (checked 2026-12-28), so the card says how many apps do; the
 * per-app collector-host check lives in the auditor nerdlet.
 */

const AAC_NRQL =
  'FROM ApplicationAgentContext SELECT ' +
  'filter(uniqueCount(appName), WHERE fedramp IS true) AS gov, ' +
  'filter(uniqueCount(appName), WHERE fedramp IS false) AS commercial, ' +
  'filter(uniqueCount(appName), WHERE fedramp IS NOT NULL) AS flagged, ' +
  'uniqueCount(appName) AS total SINCE 1 day ago';

const INGEST_NRQL =
  "FROM NrConsumption SELECT sum(GigabytesIngested) AS gb FACET usageMetric SINCE 1 week ago LIMIT MAX";

const buildQuery = (accountId) => `
  query {
    actor {
      account(id: ${Number(accountId)}) {
        apm: nrql(query: ${JSON.stringify(AAC_NRQL)}) { results }
        ingest: nrql(query: ${JSON.stringify(INGEST_NRQL)}) { results }
      }
    }
    currentUser {
      account(id: ${Number(accountId)}) {
        provisioning {
          currentEntitlementSet { entitlementsList { entitlementResults { name } } }
        }
      }
    }
  }
`;

export default class FedrampScorecardVisualization extends React.Component {
  static propTypes = {
    /** Account id chosen in the visualization config (type: account-id). */
    accountId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  };

  state = { loading: false, error: null, data: null, lastRefresh: null };

  componentDidMount() {
    this.load();
  }

  componentDidUpdate(prev) {
    if (prev.accountId !== this.props.accountId) this.load();
  }

  async load() {
    const { accountId } = this.props;
    if (!accountId) {
      this.setState({ data: null, error: null, loading: false });
      return;
    }
    this.setState({ loading: true, error: null });
    try {
      const res = await NerdGraphQuery.query({ query: buildQuery(accountId) });
      if (res && res.errors && res.errors.length) {
        throw new Error(res.errors.map((e) => e.message).join('; '));
      }
      const acct = res?.data?.actor?.account || {};
      const apm = (acct.apm && acct.apm.results && acct.apm.results[0]) || { gov: 0, commercial: 0, flagged: 0, total: 0 };
      const ingestResults = (acct.ingest && acct.ingest.results) || [];
      const names =
        (res?.data?.currentUser?.account?.provisioning?.currentEntitlementSet?.entitlementsList
          ?.entitlementResults || []).map((e) => e && e.name).filter(Boolean);
      this.setState({
        loading: false,
        lastRefresh: new Date(),
        data: {
          entitled: names.includes('fedramp'),
          capable: names.includes('fedramp_capable'),
          gov: Number(apm.gov) || 0,
          commercial: Number(apm.commercial) || 0,
          flagged: Number(apm.flagged) || 0,
          total: Number(apm.total) || 0,
          dataTypes: ingestResults.length,
          totalGb: ingestResults.reduce((s, r) => s + (Number(r.gb) || 0), 0),
        },
      });
    } catch (e) {
      this.setState({ loading: false, error: e.message });
    }
  }

  render() {
    const { accountId } = this.props;
    const { loading, error, data, lastRefresh } = this.state;

    if (!accountId) {
      return (
        <div className="scorecard scorecard--empty">
          <BlockText>Select an account in this visualization&apos;s configuration.</BlockText>
        </div>
      );
    }
    if (loading) return <Spinner />;
    if (error) {
      return (
        <div className="scorecard scorecard--empty">
          <BlockText>Could not load: {error}</BlockText>
        </div>
      );
    }
    if (!data) return null;

    const tone = data.entitled ? 'ok' : data.capable ? 'man' : 'bad';
    const label = data.entitled ? 'FedRAMP entitled' : data.capable ? 'FedRAMP-capable (not enabled)' : 'Not FedRAMP entitled';
    const asOf = lastRefresh
      ? lastRefresh.toLocaleString(undefined, { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
      : '';

    return (
      <div className="scorecard">
        <HeadingText type={HeadingText.TYPE.HEADING_5}>FedRAMP posture · account {accountId}</HeadingText>
        <div className={`scorecard__badge scorecard__badge--${tone}`}>{label}</div>
        <div className="scorecard__rows">
          <div className="scorecard__row">
            <span className="scorecard__k">APM apps on gov</span>
            <span className="scorecard__v">
              {data.flagged > 0
                ? `${data.gov}/${data.total}${data.commercial > 0 ? ` · ${data.commercial} commercial` : ''}${
                    data.flagged < data.total ? ` · ${data.total - data.flagged} no flag` : ''
                  }`
                : data.total > 0
                ? `${data.total} reporting · no flag`
                : '0'}
            </span>
          </div>
          <div className="scorecard__row">
            <span className="scorecard__k">Ingest data types</span>
            <span className="scorecard__v">{data.dataTypes}</span>
          </div>
          <div className="scorecard__row">
            <span className="scorecard__k">Ingest (7d)</span>
            <span className="scorecard__v">{data.totalGb.toFixed(1)} GB</span>
          </div>
        </div>
        <div className="scorecard__foot">Read-only · as of {asOf}</div>
      </div>
    );
  }
}
