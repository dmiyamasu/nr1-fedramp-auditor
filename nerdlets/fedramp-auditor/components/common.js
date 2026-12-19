import React from 'react';
import PropTypes from 'prop-types';
import { COMPLIANCE_STATUS } from '../constants/endpoints';

/** Compliance status badge. */
export function Badge({ status }) {
  const cls =
    status === COMPLIANCE_STATUS.COMPLIANT
      ? 'ok'
      : status === COMPLIANCE_STATUS.NON_COMPLIANT
      ? 'bad'
      : 'man';
  return <span className={`fra-badge fra-badge--${cls}`}>{status}</span>;
}
Badge.propTypes = { status: PropTypes.string };

/** Tally COMPLIANT / NON-COMPLIANT / CHECK MANUALLY across rows. */
export function counts(rows) {
  return (rows || []).reduce(
    (a, r) => {
      a.total += 1;
      if (r.status === COMPLIANCE_STATUS.COMPLIANT) a.ok += 1;
      else if (r.status === COMPLIANCE_STATUS.NON_COMPLIANT) a.bad += 1;
      else a.man += 1;
      return a;
    },
    { total: 0, ok: 0, bad: 0, man: 0 }
  );
}

/** Copy text to clipboard (best-effort, no throw). */
export function copy(text) {
  try {
    if (navigator.clipboard) navigator.clipboard.writeText(text);
  } catch (e) {
    /* ignore */
  }
}
