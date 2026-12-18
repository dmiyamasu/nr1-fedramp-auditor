/**
 * exportUtils.js
 *
 * Client-side report export. Serializes audit results to RFC 4180 CSV or JSON
 * and triggers a browser download via a Blob + object URL. No server round-trip.
 *
 * The download is always user-initiated (an Export button in the UI); these
 * helpers only build the file and hand it to the browser.
 */

/** Quote a single CSV cell if it contains a comma, quote, CR or LF. */
export function escapeCsvCell(value) {
  if (value === null || value === undefined) return '';
  const s = String(value);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * Serialize an array of row objects to a CSV string.
 *
 * @param {Array<object>} rows
 * @param {Array<{key:string, label?:string}>|string[]} [columns]
 *   Column spec. If omitted, uses the union of keys across rows (stable order of
 *   first appearance). String entries are treated as {key, label:key}.
 * @returns {string} CSV text with CRLF line endings (RFC 4180).
 */
export function serializeCsv(rows, columns) {
  const list = Array.isArray(rows) ? rows : [];

  let cols;
  if (columns && columns.length) {
    cols = columns.map((c) => (typeof c === 'string' ? { key: c, label: c } : { key: c.key, label: c.label || c.key }));
  } else {
    const seen = [];
    for (const row of list) {
      for (const k of Object.keys(row || {})) if (!seen.includes(k)) seen.push(k);
    }
    cols = seen.map((k) => ({ key: k, label: k }));
  }

  const lines = [];
  lines.push(cols.map((c) => escapeCsvCell(c.label)).join(','));
  for (const row of list) {
    lines.push(cols.map((c) => escapeCsvCell(row ? row[c.key] : '')).join(','));
  }
  return lines.join('\r\n');
}

/** Serialize any JSON-serializable value to a pretty JSON string. */
export function serializeJson(data) {
  return JSON.stringify(data, null, 2);
}

/**
 * Trigger a browser download of `content`. Safe no-op (returns false) when no
 * DOM is present (e.g. unit tests), so callers can test serialization separately.
 *
 * @returns {boolean} whether a download was triggered.
 */
export function triggerDownload(filename, content, mimeType = 'text/plain;charset=utf-8') {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return false;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Release the object URL on the next tick so the download has a chance to start.
  setTimeout(() => URL.revokeObjectURL(url), 0);
  return true;
}

/** Build a timestamped filename, e.g. fedramp-apm-audit-2026-12-18.csv */
export function timestampedFilename(base, ext) {
  const date = new Date().toISOString().slice(0, 10);
  return `${base}-${date}.${ext}`;
}

/** Serialize rows to CSV and download. */
export function exportCsv(rows, { columns, filenameBase = 'fedramp-audit' } = {}) {
  const csv = serializeCsv(rows, columns);
  return triggerDownload(timestampedFilename(filenameBase, 'csv'), csv, 'text/csv;charset=utf-8');
}

/** Serialize data to JSON and download. */
export function exportJson(data, { filenameBase = 'fedramp-audit' } = {}) {
  const json = serializeJson(data);
  return triggerDownload(timestampedFilename(filenameBase, 'json'), json, 'application/json;charset=utf-8');
}

export default {
  escapeCsvCell,
  serializeCsv,
  serializeJson,
  triggerDownload,
  timestampedFilename,
  exportCsv,
  exportJson,
};
