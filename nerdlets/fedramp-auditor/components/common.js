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

/**
 * Copy text to the clipboard. Nerdlets run in a sandboxed iframe where the async
 * Clipboard API is usually blocked by permissions policy, so try the legacy
 * execCommand('copy') path first and fall back to the async API. Always resolves
 * to a boolean (never throws, never leaves an unhandled rejection).
 *
 * @returns {Promise<boolean>} whether the copy succeeded.
 */
export function copy(text) {
  // Legacy path — works inside the restricted nerdlet iframe.
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, String(text).length);
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (e) {
      ok = false;
    }
    document.body.removeChild(ta);
    if (ok) return Promise.resolve(true);
  } catch (e) {
    /* fall through to async API */
  }
  // Async fallback — swallow the rejection the sandbox may throw.
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(
        () => true,
        () => false
      );
    }
  } catch (e) {
    /* ignore */
  }
  return Promise.resolve(false);
}
