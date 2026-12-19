import React, { useState } from 'react';
import PropTypes from 'prop-types';
import { Button } from 'nr1';

/** Read-only control bar: account multi-select, refresh, export, as-of stamp. */
export default function AccountBar({
  accounts,
  selectedIds,
  onToggle,
  onToggleAll,
  onRefresh,
  onExportCsv,
  onExportJson,
  loading,
  lastRefresh,
}) {
  const [open, setOpen] = useState(false);
  const allSelected = accounts.length > 0 && selectedIds.length === accounts.length;
  const label = allSelected ? `All (${accounts.length})` : `${selectedIds.length} selected`;
  const asOf = lastRefresh
    ? `Data as of ${lastRefresh.toLocaleString(undefined, {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        timeZoneName: 'short',
      })}`
    : '';

  return (
    <div className="fra-bar">
      <div className="fra-acct">
        <Button type={Button.TYPE.NORMAL} onClick={() => setOpen((o) => !o)}>
          {`Accounts: ${label} ▾`}
        </Button>
        {open && (
          <div className="fra-acct__menu">
            <div className="fra-acct__item" onClick={() => onToggleAll(!allSelected)}>
              <input type="checkbox" readOnly checked={allSelected} />
              <strong>All accessible accounts</strong>
            </div>
            <div className="fra-acct__sep" />
            {accounts.map((a) => (
              <div key={a.id} className="fra-acct__item" onClick={() => onToggle(a.id)}>
                <input type="checkbox" readOnly checked={selectedIds.includes(a.id)} />
                <span>{a.name}</span>
                <span className="fra-acct__id">{a.id}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <Button type={Button.TYPE.NORMAL} onClick={onRefresh} disabled={loading}>
        {loading ? 'Refreshing…' : '↻ Refresh audit'}
      </Button>

      <div className="fra-bar__spacer" />
      <span className="fra-asof">{asOf}</span>

      <Button type={Button.TYPE.NORMAL} onClick={onExportCsv} disabled={loading}>
        Export APM CSV
      </Button>
      <Button type={Button.TYPE.PRIMARY} onClick={onExportJson} disabled={loading}>
        Export evidence JSON
      </Button>
    </div>
  );
}

AccountBar.propTypes = {
  accounts: PropTypes.array.isRequired,
  selectedIds: PropTypes.array.isRequired,
  onToggle: PropTypes.func.isRequired,
  onToggleAll: PropTypes.func.isRequired,
  onRefresh: PropTypes.func.isRequired,
  onExportCsv: PropTypes.func.isRequired,
  onExportJson: PropTypes.func.isRequired,
  loading: PropTypes.bool,
  lastRefresh: PropTypes.instanceOf(Date),
};
