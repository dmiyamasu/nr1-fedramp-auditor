import React from 'react';
import { AccountsQuery, Tabs, TabsItem } from 'nr1';

import './styles.scss';

import AccountBar from './components/AccountBar';
import ExecutiveSummaryTab from './components/ExecutiveSummaryTab';
import ApmAuditTab from './components/ApmAuditTab';
import InfraAuditTab from './components/InfraAuditTab';
import BrowserAuditTab from './components/BrowserAuditTab';
import IngestCoverageTab from './components/IngestCoverageTab';
import ReadinessBanner from './components/ReadinessBanner';

import { auditApm } from './services/apmAuditService';
import { auditInfra } from './services/infraAuditService';
import { auditBrowser } from './services/browserAuditService';
import { fetchIngestCoverage } from './services/ingestService';
import { auditEntitlements } from './services/entitlementService';
import { serializeCsv, serializeJson, triggerDownload, timestampedFilename } from './utils/exportUtils';

// Accounts audited automatically on open, and the most allowed in one audit.
const AUTO_RUN_MAX_ACCOUNTS = 5;
const MAX_ACCOUNTS_PER_RUN = 25;

const EMPTY = {
  apm: { instanceRows: [], appRows: [], summary: {} },
  infra: { rows: [] },
  browser: { apps: [] },
  ingest: { rows: [], total: 0, eventTypes: [] },
  entitlement: { perAccount: [], entitled: [], capableOnly: [], notEntitled: [], checked: 0 },
};

/**
 * Read-only FedRAMP endpoint compliance auditor. Queries live via the nr1 SDK,
 * visualizes across five tabs, and exports CSV/JSON. Persists nothing.
 */
export default class FedrampAuditorNerdlet extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      accounts: [],
      selectedIds: [],
      loading: true,
      error: null,
      notice: null,
      lastRefresh: null,
      ingestSnapshot: null,
      ...EMPTY,
    };
  }

  onIngestSnapshot = (snap) => this.setState({ ingestSnapshot: snap });

  componentDidMount() {
    this.loadAccounts();
  }

  accountName = (id) => {
    const a = this.state.accounts.find((x) => x.id === id);
    return a ? a.name : String(id);
  };

  async loadAccounts() {
    try {
      const res = await AccountsQuery.query();
      if (res && res.error) throw new Error(res.error.message || String(res.error));
      const list = Array.isArray(res && res.data)
        ? res.data
        : (res && res.data && res.data.actor && res.data.actor.accounts) ||
          (res && res.actor && res.actor.accounts) ||
          [];
      const accounts = list.map((a) => ({ id: a.id, name: a.name }));
      if (accounts.length <= AUTO_RUN_MAX_ACCOUNTS) {
        this.setState({ accounts, selectedIds: accounts.map((a) => a.id) }, this.runAudit);
      } else {
        // Many accounts (e.g. an enterprise or internal login): never audit them all by default.
        this.setState({
          accounts,
          selectedIds: [],
          loading: false,
          notice: `You have access to ${accounts.length} accounts. Choose up to ${MAX_ACCOUNTS_PER_RUN} in the Accounts menu, then click Refresh audit.`,
        });
      }
    } catch (e) {
      this.setState({ loading: false, error: e.message });
    }
  }

  toggle = (id) => {
    this.setState((s) => ({
      selectedIds: s.selectedIds.includes(id)
        ? s.selectedIds.filter((x) => x !== id)
        : [...s.selectedIds, id],
    }));
  };

  toggleAll = (on) => {
    this.setState((s) => ({ selectedIds: on ? s.accounts.map((a) => a.id) : [] }));
  };

  mergeIngest = async (ids) => {
    const byMetric = new Map();
    const types = new Set();
    for (const id of ids) {
      try {
        // eslint-disable-next-line no-await-in-loop
        const r = await fetchIngestCoverage({ accountId: id });
        (r.eventTypes || []).forEach((t) => types.add(t));
        (r.rows || []).forEach((row) => {
          const cur = byMetric.get(row.metric) || { ...row, gb: 0 };
          cur.gb += row.gb;
          byMetric.set(row.metric, cur);
        });
      } catch (e) {
        /* skip account that errors; keep the rest */
      }
    }
    const rows = Array.from(byMetric.values()).sort((a, b) => b.gb - a.gb);
    const total = rows.reduce((s, r) => s + r.gb, 0);
    return { rows, total, eventTypes: Array.from(types).sort() };
  };

  runAudit = async () => {
    const ids = this.state.selectedIds.map(Number);
    if (!ids.length) {
      this.setState({ loading: false, lastRefresh: new Date(), ...EMPTY });
      return;
    }
    if (ids.length > MAX_ACCOUNTS_PER_RUN) {
      this.setState({
        loading: false,
        error: `${ids.length} accounts selected. Select ${MAX_ACCOUNTS_PER_RUN} or fewer per audit to keep queries fast and within API limits.`,
      });
      return;
    }
    this.setState({ loading: true, error: null, notice: null });
    try {
      const [apm, infra, browser, ingest, entitlement] = await Promise.all([
        auditApm({ accountIds: ids }),
        auditInfra({ accountIds: ids }),
        auditBrowser({ accountIds: ids }),
        this.mergeIngest(ids),
        auditEntitlements({ accountIds: ids }),
      ]);
      this.setState({ apm, infra, browser, ingest, entitlement, loading: false, lastRefresh: new Date() });
    } catch (e) {
      this.setState({ loading: false, error: e.message });
    }
  };

  exportCsv = () => {
    const cols = [
      { key: 'accountId', label: 'account_id' },
      { key: 'appName', label: 'app_name' },
      { key: 'language', label: 'language' },
      { key: 'guid', label: 'guid' },
      { key: 'instanceHost', label: 'instance_host' },
      { key: 'instanceId', label: 'instance_id' },
      { key: 'source', label: 'signal_source' },
      { key: 'status', label: 'compliance_status' },
      { key: 'reason', label: 'reason' },
    ];
    const csv = serializeCsv(this.state.apm.instanceRows, cols);
    triggerDownload(timestampedFilename('apm_fedramp_audit', 'csv'), csv, 'text/csv;charset=utf-8');
  };

  exportJson = () => {
    const { apm, infra, browser, ingest, entitlement, ingestSnapshot, selectedIds, lastRefresh } = this.state;
    const payload = {
      generatedAt: (lastRefresh || new Date()).toISOString(),
      accounts: selectedIds,
      entitlement,
      apm,
      infra,
      browser,
      ingest,
      ingestRoutingSnapshot: ingestSnapshot || null,
    };
    triggerDownload(
      timestampedFilename('fedramp_evidence', 'json'),
      serializeJson(payload),
      'application/json;charset=utf-8'
    );
  };

  render() {
    const { accounts, selectedIds, loading, error, notice, lastRefresh, apm, infra, browser, ingest, entitlement, ingestSnapshot } = this.state;
    return (
      <div className="fra-root">
        <AccountBar
          accounts={accounts}
          selectedIds={selectedIds}
          onToggle={this.toggle}
          onToggleAll={this.toggleAll}
          onRefresh={this.runAudit}
          onExportCsv={this.exportCsv}
          onExportJson={this.exportJson}
          loading={loading}
          lastRefresh={lastRefresh}
        />
        {error && (
          <div className="fra-banner" style={{ background: '#fdecec', borderColor: '#f3b0b0', color: '#a11' }}>
            Error: {error}
          </div>
        )}
        {notice && (
          <div className="fra-banner" style={{ background: '#eef4fb', borderColor: '#c7dcf2', color: '#244b6b' }}>
            {notice}
          </div>
        )}
        <ReadinessBanner loading={loading} entitlement={entitlement} apm={apm} ingest={ingest} />
        <Tabs defaultValue="summary">
          <TabsItem label="Executive Summary" value="summary">
            <ExecutiveSummaryTab
              loading={loading}
              apm={apm}
              infra={infra}
              browser={browser}
              ingest={ingest}
              accountCount={selectedIds.length}
            />
          </TabsItem>
          <TabsItem label="APM" value="apm">
            <ApmAuditTab loading={loading} apm={apm} accountName={this.accountName} />
          </TabsItem>
          <TabsItem label="Infrastructure" value="infra">
            <InfraAuditTab loading={loading} infra={infra} accountName={this.accountName} />
          </TabsItem>
          <TabsItem label="Browser" value="browser">
            <BrowserAuditTab loading={loading} browser={browser} accountName={this.accountName} />
          </TabsItem>
          <TabsItem label="Ingest Coverage" value="ingest">
            <IngestCoverageTab
              loading={loading}
              ingest={ingest}
              accountCount={selectedIds.length}
              ingestSnapshot={ingestSnapshot}
              onIngestSnapshot={this.onIngestSnapshot}
            />
          </TabsItem>
        </Tabs>
      </div>
    );
  }
}
