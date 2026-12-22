/**
 * csvParser.js
 *
 * Client-side RFC 4180 CSV parser plus a flexible mapper for the account-team
 * "ingest-routing snapshot" export (the internal gov-vs-non-gov numbers an
 * account team pulls and shares out-of-band). Parsed entirely in the browser
 * via FileReader — no upload, no external request — and never persisted; the
 * parsed rows are shown in-session and included in the JSON evidence export.
 */

/** Parse CSV text into a header array + 2D array of string cells. */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  let started = false;
  const src = String(text == null ? '' : text);
  const pushField = () => {
    row.push(field);
    field = '';
  };
  const pushRow = () => {
    pushField();
    rows.push(row);
    row = [];
    started = false;
  };
  for (let i = 0; i < src.length; i += 1) {
    const c = src[i];
    if (inQuotes) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i += 1;
        } else inQuotes = false;
      } else field += c;
      continue;
    }
    if (c === '"') {
      inQuotes = true;
      started = true;
    } else if (c === ',') {
      pushField();
      started = true;
    } else if (c === '\n') {
      pushRow();
    } else if (c === '\r') {
      if (src[i + 1] === '\n') i += 1;
      pushRow();
    } else {
      field += c;
      started = true;
    }
  }
  if (started || field.length > 0 || row.length > 0) pushRow();
  return { headers: rows.length ? rows[0] : [], records: rows.slice(1) };
}

const normalize = (h) => String(h == null ? '' : h).trim().toLowerCase().replace(/[\s.\-]+/g, '_');

// canonical field -> accepted header aliases (normalized)
const SCHEMA = {
  account_id: { required: true, aliases: ['account_id', 'accountid', 'account'] },
  request_type: { aliases: ['request_type', 'telemetry_source', 'source', 'type', 'data_type', 'capability'] },
  percent_non_gov: {
    numeric: true,
    aliases: ['percent_non_gov', 'pct_non_gov', 'pct_bytes_non_gov', 'non_gov', 'percent_nongov', 'pct_bytes_nongov'],
  },
  percent_gov: { numeric: true, aliases: ['percent_gov', 'pct_gov', 'pct_bytes_gov', 'gov'] },
  notes: { aliases: ['notes', 'note', 'comment', 'comments'] },
  snapshot_date: { aliases: ['snapshot_date', 'date'] },
};

const isBlank = (v) => v === undefined || v === null || String(v).trim() === '';

/**
 * Parse + lightly validate an account-team ingest-routing CSV.
 * @returns {{rows:object[], errors:{row:number,message:string}[], recognizedFields:string[], unknownColumns:string[], rowCount:number}}
 */
export function parseIngestRoutingCsv(text) {
  const { headers, records } = parseCsv(text);
  const errors = [];
  if (!headers.length) {
    return { rows: [], errors: [{ row: 0, message: 'File is empty or has no header row.' }], recognizedFields: [], unknownColumns: [], rowCount: 0 };
  }

  const aliasToCanonical = {};
  for (const [canonical, def] of Object.entries(SCHEMA)) {
    for (const a of def.aliases) aliasToCanonical[normalize(a)] = canonical;
  }
  const map = {};
  const unknownColumns = [];
  headers.forEach((h, idx) => {
    const c = aliasToCanonical[normalize(h)];
    if (c) map[idx] = c;
    else unknownColumns.push(h);
  });
  const recognizedFields = Array.from(new Set(Object.values(map)));
  if (!recognizedFields.includes('account_id')) {
    errors.push({ row: 0, message: 'Missing required column: account_id (or an accepted alias).' });
  }

  const rows = [];
  records.forEach((cells, r) => {
    const rowNum = r + 2;
    if (cells.every(isBlank)) return;
    const obj = { _row: rowNum };
    for (const [idxStr, canonical] of Object.entries(map)) {
      obj[canonical] = cells[Number(idxStr)] !== undefined ? cells[Number(idxStr)] : '';
    }
    if (recognizedFields.includes('account_id') && isBlank(obj.account_id)) {
      errors.push({ row: rowNum, message: 'account_id is blank.' });
    }
    for (const canonical of ['percent_non_gov', 'percent_gov']) {
      if (recognizedFields.includes(canonical) && !isBlank(obj[canonical])) {
        const n = Number(String(obj[canonical]).replace('%', '').trim());
        if (!Number.isNaN(n)) obj[canonical] = n;
      }
    }
    rows.push(obj);
  });

  return { rows, errors, recognizedFields, unknownColumns, rowCount: rows.length };
}

export const INGEST_ROUTING_FIELDS = Object.keys(SCHEMA);

export default { parseCsv, parseIngestRoutingCsv, INGEST_ROUTING_FIELDS };
