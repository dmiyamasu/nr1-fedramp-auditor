/**
 * Jest mock of the `nr1` SDK.
 *
 * The real `nr1` module is injected by the New Relic CLI/webpack at runtime and
 * is not resolvable in a plain Node/Jest environment, so services that import
 * from 'nr1' are mapped here (see jest.moduleNameMapper in package.json).
 *
 * This is a READ-ONLY visualizer: it never writes to NerdStorage. Only the
 * read/query SDK surfaces are mocked. NerdGraphQuery and NrqlQuery are stubs
 * that throw unless a test overrides them (jest.spyOn / jest.fn).
 */

const notImplemented = (name) => () => {
  throw new Error(`nr1 mock: ${name} not stubbed in this test`);
};

export const NerdGraphQuery = { query: notImplemented('NerdGraphQuery.query') };
// FORMAT_TYPE mirrors the real SDK so code that passes `formatType` runs under test.
export const NrqlQuery = {
  query: notImplemented('NrqlQuery.query'),
  FORMAT_TYPE: { CHART: 'chart', RAW: 'raw', EVENT_DEFINITION: 'eventDefinition' },
};
export const AccountsQuery = { query: notImplemented('AccountsQuery.query') };

export default { NerdGraphQuery, NrqlQuery, AccountsQuery };
