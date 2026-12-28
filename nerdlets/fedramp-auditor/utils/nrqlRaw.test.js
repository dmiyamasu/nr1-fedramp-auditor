import { assertNoNrqlError, facetName, rawFacets, rawFirstResult, rawValue } from './nrqlRaw';

describe('nrqlRaw', () => {
  // Same shape as a real raw result for FACET eventType().
  const real = {
    data: {
      facets: [
        { name: 'Metric', results: [{ count: 6580 }] },
        { name: ['Log', 'extra'], results: [{ count: 1249 }] },
      ],
    },
  };

  test('rawFacets returns facets, or [] when missing', () => {
    expect(rawFacets(real)).toHaveLength(2);
    expect(rawFacets({})).toEqual([]);
    expect(rawFacets(null)).toEqual([]);
  });

  test('facetName handles string and array names', () => {
    expect(facetName(rawFacets(real)[0])).toBe('Metric');
    expect(facetName(rawFacets(real)[1])).toBe('Log');
  });

  test('rawValue prefers the alias, then the function name, then the only value', () => {
    expect(rawValue({ agentVersion: '1.60' }, 'agentVersion', 'latest')).toBe('1.60');
    expect(rawValue({ latest: '1.60' }, 'agentVersion', 'latest')).toBe('1.60');
    expect(rawValue({ other: 'x' }, 'agentVersion', 'latest')).toBe('x');
    expect(rawValue(undefined, 'a')).toBeNull();
  });

  test('rawValue keeps a zero value', () => {
    expect(rawValue({ gb: 0 }, 'gb', 'sum')).toBe(0);
  });

  test('rawFirstResult reads SHOW EVENT TYPES style results', () => {
    expect(rawFirstResult({ data: { results: [{ eventTypes: ['A', 'B'] }] } }).eventTypes).toEqual(['A', 'B']);
    expect(rawFirstResult({ data: { results: [] } })).toBeNull();
  });

  test('assertNoNrqlError throws on an error result only', () => {
    expect(() => assertNoNrqlError({ error: { message: 'bad nrql' } })).toThrow('bad nrql');
    expect(() => assertNoNrqlError({ data: {} })).not.toThrow();
  });
});
