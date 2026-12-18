import {
  escapeCsvCell,
  serializeCsv,
  serializeJson,
  timestampedFilename,
  triggerDownload,
} from './exportUtils';

describe('escapeCsvCell', () => {
  test('leaves plain values unquoted', () => {
    expect(escapeCsvCell('plain')).toBe('plain');
    expect(escapeCsvCell(42)).toBe('42');
    expect(escapeCsvCell(null)).toBe('');
  });

  test('quotes and escapes cells with commas, quotes, or newlines', () => {
    expect(escapeCsvCell('a,b')).toBe('"a,b"');
    expect(escapeCsvCell('say "hi"')).toBe('"say ""hi"""');
    expect(escapeCsvCell('line1\nline2')).toBe('"line1\nline2"');
  });
});

describe('serializeCsv', () => {
  test('uses explicit columns with labels and CRLF endings', () => {
    const rows = [{ guid: 'g1', status: 'COMPLIANT' }];
    const csv = serializeCsv(rows, [
      { key: 'guid', label: 'GUID' },
      { key: 'status', label: 'Compliance' },
    ]);
    expect(csv).toBe('GUID,Compliance\r\ng1,COMPLIANT');
  });

  test('derives columns from row keys when not specified', () => {
    const csv = serializeCsv([{ a: 1, b: 2 }, { a: 3, b: 4 }]);
    expect(csv).toBe('a,b\r\n1,2\r\n3,4');
  });

  test('escapes values needing quotes', () => {
    const csv = serializeCsv([{ name: 'Smith, John' }]);
    expect(csv).toBe('name\r\n"Smith, John"');
  });

  test('empty rows produce a header-only (or empty) output', () => {
    expect(serializeCsv([], ['a', 'b'])).toBe('a,b');
  });
});

describe('serializeJson', () => {
  test('pretty-prints JSON', () => {
    expect(serializeJson({ a: 1 })).toBe('{\n  "a": 1\n}');
  });
});

describe('timestampedFilename', () => {
  test('includes an ISO date and extension', () => {
    expect(timestampedFilename('fedramp-apm', 'csv')).toMatch(/^fedramp-apm-\d{4}-\d{2}-\d{2}\.csv$/);
  });
});

describe('triggerDownload', () => {
  test('creates and clicks an anchor when a DOM + object URL exist', () => {
    const origCreate = URL.createObjectURL;
    const origRevoke = URL.revokeObjectURL;
    URL.createObjectURL = jest.fn(() => 'blob:mock');
    URL.revokeObjectURL = jest.fn();
    const clickSpy = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const ok = triggerDownload('f.csv', 'a,b\r\n1,2', 'text/csv');
    expect(ok).toBe(true);
    expect(URL.createObjectURL).toHaveBeenCalled();
    expect(clickSpy).toHaveBeenCalled();

    clickSpy.mockRestore();
    URL.createObjectURL = origCreate;
    URL.revokeObjectURL = origRevoke;
  });
});
