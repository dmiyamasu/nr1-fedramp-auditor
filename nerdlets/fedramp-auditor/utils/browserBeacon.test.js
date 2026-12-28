import { beaconHost, isGovBeacon, effectiveCounts } from './browserBeacon';

describe('beaconHost', () => {
  it('strips scheme, port and path and lowercases', () => {
    expect(beaconHost('HTTPS://Gov-Bam.nr-data.net:443/x')).toBe('gov-bam.nr-data.net');
    expect(beaconHost('bam.nr-data.net')).toBe('bam.nr-data.net');
  });
  it('returns empty for missing values', () => {
    expect(beaconHost(null)).toBe('');
    expect(beaconHost(undefined)).toBe('');
  });
});

describe('isGovBeacon', () => {
  it('matches the gov host only', () => {
    expect(isGovBeacon('gov-bam.nr-data.net')).toBe(true);
    expect(isGovBeacon('bam.nr-data.net')).toBe(false);
    expect(isGovBeacon('bam.eu01.nr-data.net')).toBe(false);
    expect(isGovBeacon('evil-gov-bam.nr-data.net.example.com')).toBe(false);
  });
});

describe('effectiveCounts', () => {
  it('prefers observed requests', () => {
    const c = effectiveCounts({ fedrampRequests: 3, nonFedrampRequests: 0, beacon: 'bam.nr-data.net' });
    expect(c).toEqual({ fedrampRequests: 3, nonFedrampRequests: 0, basis: 'observed requests' });
  });
  it('falls back to a commercial configured beacon', () => {
    const c = effectiveCounts({ fedrampRequests: 0, nonFedrampRequests: 0, beacon: 'bam.nr-data.net', errorBeacon: 'bam.nr-data.net' });
    expect(c).toEqual({ fedrampRequests: 0, nonFedrampRequests: 1, basis: 'configured beacon' });
  });
  it('falls back to a gov configured beacon', () => {
    const c = effectiveCounts({ beacon: 'gov-bam.nr-data.net', errorBeacon: 'gov-bam.nr-data.net' });
    expect(c).toEqual({ fedrampRequests: 1, nonFedrampRequests: 0, basis: 'configured beacon' });
  });
  it('treats a mixed config as non-gov', () => {
    const c = effectiveCounts({ beacon: 'gov-bam.nr-data.net', errorBeacon: 'bam.nr-data.net' });
    expect(c.nonFedrampRequests).toBe(1);
    expect(c.fedrampRequests).toBe(0);
  });
  it('reports none when there is no evidence', () => {
    expect(effectiveCounts({})).toEqual({ fedrampRequests: 0, nonFedrampRequests: 0, basis: 'none' });
    expect(effectiveCounts()).toEqual({ fedrampRequests: 0, nonFedrampRequests: 0, basis: 'none' });
  });
});
