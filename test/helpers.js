// Test helpers: Komoot tours and a Komoot client without network.

import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { KomootError, normalizeTour } from '../src/komootClient.js';
import { createKomootService } from '../src/komoot.js';
import { createStore } from '../src/store.js';
import { createIntegration } from '../src/integration.js';

// Wednesday 10 June 2026, noon (local time of the test run).
export const NOW = new Date(2026, 5, 10, 12, 0, 0);

export const daysAgo = (days, from = NOW) => new Date(from.getTime() - days * 86400000);

let nextId = 1000;

/** A tour as the Komoot API lists it. */
export function apiTour(overrides = {}) {
  nextId += 1;
  return {
    id: nextId,
    type: 'tour_recorded',
    name: `Tour ${nextId}`,
    sport: 'hike',
    date: daysAgo(1).toISOString(),
    distance: 12022.7,
    duration: 3753,
    time_in_motion: 3600,
    elevation_up: 456.4,
    elevation_down: 450,
    ...overrides,
  };
}

/** A normalized tour, as the service hands it around. */
export const tour = (overrides) => normalizeTour(apiTour(overrides));

export const CREDENTIALS = { email: 'jane@example.com', password: 'secret' };
export const ACCOUNT = { userId: '1234567890', displayName: 'Jane' };

/**
 * Komoot client double: `recorded` and `planned` are API tours, newest
 * first. `fail` set to a KomootError makes the next calls throw it.
 */
export function createFakeKomoot({ recorded = [], planned = [] } = {}) {
  const fake = {
    recorded,
    planned,
    fail: null,
    logins: 0,
    listCalls: 0,
    async login(email, password) {
      if (fake.fail) throw fake.fail;
      if (email !== CREDENTIALS.email || password !== CREDENTIALS.password) {
        throw new KomootError('Komoot answered HTTP 401', 401);
      }
      fake.logins += 1;
      return { ...ACCOUNT, token: `token-${fake.logins}` };
    },
    async listTours(session, { type, limit = 100, since } = {}) {
      if (fake.fail) throw fake.fail;
      fake.listCalls += 1;
      const source = type === 'tour_planned' ? fake.planned : fake.recorded;
      const tours = source.map(normalizeTour);
      return since ? tours.filter((t) => new Date(t.date) >= since) : tours.slice(0, limit);
    },
  };
  return fake;
}

/** A wired integration on the SDK's fake Gladys. */
export function setup({ config = CREDENTIALS, komoot = createFakeKomoot(), store } = {}) {
  const gladys = createFakeGladys({ config });
  const service = createKomootService({
    client: komoot,
    store: store ?? createStore(null),
    now: () => NOW,
  });
  const integration = createIntegration(gladys, { service });
  return { gladys, service, integration, komoot };
}
