import React from 'react';
import PropTypes from 'prop-types';
import { Spinner, HeadingText, navigation } from 'nr1';
import { Badge } from './common';
import { INFRA } from '../constants/endpoints';

/** Read-only Infrastructure host list with an Inventory deep-link. */
export default function InfraAuditTab({ loading, infra, accountName }) {
  if (loading) return <Spinner />;
  const rows = infra.rows || [];

  const openEntity = (guid) => {
    if (guid && navigation && navigation.openStackedEntity) navigation.openStackedEntity(guid);
  };

  return (
    <div>
      <HeadingText type={HeadingText.TYPE.HEADING_3}>
        Infrastructure host audit <span className="fra-pill">read-only</span>
      </HeadingText>
      <div className="fra-note">
        Hosts from <code>SystemSample</code>. FedRAMP for Infra is signaled by <code>fedramp: true</code>{' '}
        in newrelic-infra.yml (agent ≥ 1.15.0) or the gov-* endpoints — not a queryable per-host
        field, so Status is <em>Check manually</em>; use the Inventory link to confirm at{' '}
        <code>{INFRA.UI_INVENTORY_PATH}</code>. These rows are included in Export.
      </div>
      <table className="fra-table">
        <thead>
          <tr>
            <th>Hostname</th>
            <th>Account</th>
            <th>OS</th>
            <th>Agent</th>
            <th>Inventory</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={6} className="fra-muted" style={{ textAlign: 'center', padding: '24px' }}>
                No hosts reporting in the selected account(s).
              </td>
            </tr>
          )}
          {rows.map((h, i) => (
            <tr key={`${h.hostname}-${i}`}>
              <td>
                <strong className="mono">{h.hostname}</strong>
              </td>
              <td className="fra-muted">{accountName(h.accountId)}</td>
              <td>{h.os}</td>
              <td className="mono">{h.agentVersion}</td>
              <td>
                {h.entityGuid ? (
                  <a
                    href="#"
                    onClick={(e) => {
                      e.preventDefault();
                      openEntity(h.entityGuid);
                    }}
                  >
                    Open in Inventory ↗
                  </a>
                ) : (
                  <span className="fra-muted">—</span>
                )}
              </td>
              <td>
                <Badge status={h.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

InfraAuditTab.propTypes = {
  loading: PropTypes.bool,
  infra: PropTypes.object.isRequired,
  accountName: PropTypes.func.isRequired,
};
