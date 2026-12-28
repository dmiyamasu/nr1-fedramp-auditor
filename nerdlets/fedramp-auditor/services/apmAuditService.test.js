import { NerdGraphQuery, NrqlQuery } from 'nr1';
import { auditApm, fetchAgentContext, AGENT_CONTEXT_NRQL, SOURCE } from './apmAuditService';
import { COMPLIANCE_STATUS, hasFedrampFlag } from '../constants/endpoints';

const GUID = 'g1';
const ENTITY = { guid: GUID, name: 'demo-apm-node', accountId: 1, language: 'nodejs' };

const searchResponse = { data: { actor: { entitySearch: { results: { nextCursor: null, entities: [ENTITY] } } } } };

const instancesResponse = (collectorHost) => ({
  data: {
    actor: {
      entities: [
        {
          guid: GUID,
          account: { id: 1, name: 'Acct' },
          applicationInstancesV2: {
            applicationInstances: [
              {
                details: { host: 'h1', id: 'i1' },
                agentSettingsAttributes: [{ attribute: 'newrelic.host', value: collectorHost }],
                environmentAttributes: [],
              },
            ],
            nextCursor: null,
          },
        },
      ],
    },
  },
});

// Raw NRQL shape: one facet per instance, results ordered like the SELECT list.
const aacFacet = (fedramp) => ({
  name: ['demo-apm-node', 'inst-1', GUID],
  results: [
    { latest: fedramp },
    { latest: 'app-host' },
    { latest: '10.0.0.1' },
    { latest: 'nodejs' },
  ],
});

function mockNerdGraph(collectorHost) {
  const batch = jest.fn(async () => instancesResponse(collectorHost));
  NerdGraphQuery.query = jest.fn(async ({ variables }) => {
    if (variables && variables.guids) return batch();
    return searchResponse;
  });
  return batch;
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe('hasFedrampFlag', () => {
  it('accepts real booleans and their string forms', () => {
    expect(hasFedrampFlag(true)).toBe(true);
    expect(hasFedrampFlag(false)).toBe(true);
    expect(hasFedrampFlag('true')).toBe(true);
    expect(hasFedrampFlag('FALSE')).toBe(true);
  });
  it('rejects a missing attribute', () => {
    expect(hasFedrampFlag(null)).toBe(false);
    expect(hasFedrampFlag(undefined)).toBe(false);
    expect(hasFedrampFlag('')).toBe(false);
  });
});

describe('fetchAgentContext', () => {
  it('uses accountIds + RAW format and never selects licenseKey', async () => {
    NrqlQuery.query = jest.fn(async () => ({ data: { facets: [aacFacet(null)] } }));
    const rows = await fetchAgentContext({ accountIds: [1] });
    const arg = NrqlQuery.query.mock.calls[0][0];
    expect(arg.accountIds).toEqual([1]);
    expect(arg.formatType).toBe(NrqlQuery.FORMAT_TYPE.RAW);
    expect(arg.accountId).toBeUndefined();
    expect(AGENT_CONTEXT_NRQL).not.toMatch(/licenseKey|\*/);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ appName: 'demo-apm-node', instanceName: 'inst-1', guid: GUID, fedramp: null, host: 'app-host' });
  });

  it('keeps going when a query reports an error', async () => {
    NrqlQuery.query = jest.fn(async () => ({ error: { message: 'boom' } }));
    const warnings = [];
    const rows = await fetchAgentContext({ accountIds: [1], onProgress: (i) => i.warning && warnings.push(i.warning) });
    expect(rows).toEqual([]);
    expect(warnings).toEqual(['boom']);
  });
});

describe('auditApm', () => {
  it('falls back to the collector host when the fedramp flag is null (real commercial-account shape)', async () => {
    NrqlQuery.query = jest.fn(async () => ({ data: { facets: [aacFacet(null)] } }));
    const batch = mockNerdGraph('collector.newrelic.com');
    const { instanceRows, appRows, summary } = await auditApm({ accountIds: [1] });
    expect(batch).toHaveBeenCalledTimes(1);
    expect(instanceRows).toHaveLength(1);
    expect(instanceRows[0].source).toBe(SOURCE.INSTANCES);
    expect(instanceRows[0].status).toBe(COMPLIANCE_STATUS.NON_COMPLIANT);
    expect(appRows[0].status).toBe(COMPLIANCE_STATUS.NON_COMPLIANT);
    expect(summary.byApp.nonCompliant).toBe(1);
  });

  it('marks gov-collector as compliant through the collector host', async () => {
    NrqlQuery.query = jest.fn(async () => ({ data: { facets: [aacFacet(null)] } }));
    mockNerdGraph('gov-collector.newrelic.com');
    const { instanceRows } = await auditApm({ accountIds: [1] });
    expect(instanceRows[0].status).toBe(COMPLIANCE_STATUS.COMPLIANT);
  });

  it('still uses the flag when an event does carry fedramp=true', async () => {
    NrqlQuery.query = jest.fn(async () => ({ data: { facets: [aacFacet(true)] } }));
    const batch = mockNerdGraph('collector.newrelic.com');
    const { instanceRows } = await auditApm({ accountIds: [1] });
    expect(batch).not.toHaveBeenCalled();
    expect(instanceRows[0].source).toBe(SOURCE.AAC);
    expect(instanceRows[0].status).toBe(COMPLIANCE_STATUS.COMPLIANT);
  });

  it('falls back when the context query errors', async () => {
    NrqlQuery.query = jest.fn(async () => ({ error: { message: 'no such event' } }));
    mockNerdGraph('collector.newrelic.com');
    const { instanceRows } = await auditApm({ accountIds: [1] });
    expect(instanceRows[0].source).toBe(SOURCE.INSTANCES);
    expect(instanceRows[0].status).toBe(COMPLIANCE_STATUS.NON_COMPLIANT);
  });
});
