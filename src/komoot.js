// -----------------------------------------------------------------------------
// Komoot service: the session, the last snapshot of the tours, and the
// detection of the new tours. It knows nothing about Gladys: the integration
// layer (src/integration.js) turns its results into states, scene events and
// widget nudges.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { createKomootClient, TOUR_TYPES } from './komootClient.js';
import { hasCredentials } from './config.js';
import { statisticsSince } from './stats.js';
import { createStore } from './store.js';

const logger = createLogger({ name: 'komoot' });

// Planned tours: only the latest ones matter to detect a new one.
const PLANNED_TOURS_LIMIT = 20;
// Ids remembered per tour type to detect the new ones (newest kept).
const MAX_KNOWN_IDS = 1000;

export class MissingCredentialsError extends Error {
  constructor() {
    super('Komoot email and password are not configured');
    this.name = 'MissingCredentialsError';
  }
}

export function createKomootService({
  client = createKomootClient(),
  store = createStore(),
  now = () => new Date(),
} = {}) {
  let config;
  let session = null;
  let snapshot = null;
  let inFlight = null;

  async function login() {
    if (!hasCredentials(config)) {
      throw new MissingCredentialsError();
    }
    session = await client.login(config.email, config.password);
    logger.info(`Logged in to Komoot as user ${session.userId}`);
    const state = await store.load();
    if (state.account?.userId !== session.userId) {
      // Another account: forget the tours seen on the previous one, the next
      // refresh is a baseline that fires no event.
      await store.save({
        account: { userId: session.userId, displayName: session.displayName },
      });
    } else if (state.account.displayName !== session.displayName) {
      await store.save({
        ...state,
        account: { ...state.account, displayName: session.displayName },
      });
    }
    return session;
  }

  // Every call with the session, logging in again once when the token expired.
  async function withSession(call) {
    if (!session) {
      await login();
    }
    try {
      return await call(session);
    } catch (err) {
      if (!err.isAuthError) {
        throw err;
      }
      logger.info('Komoot token refused, logging in again');
      await login();
      return call(session);
    }
  }

  function newTours(tours, knownIds) {
    const known = new Set(knownIds);
    return tours.filter((tour) => !known.has(tour.id));
  }

  function remember(knownIds = [], tours) {
    const merged = [...new Set([...tours.map((tour) => tour.id), ...knownIds])];
    return merged.slice(0, MAX_KNOWN_IDS);
  }

  async function doRefresh() {
    const refreshedAt = now();
    const [recorded, planned] = await withSession(async (current) =>
      Promise.all([
        client.listTours(current, {
          type: TOUR_TYPES.RECORDED,
          since: statisticsSince(refreshedAt),
        }),
        client.listTours(current, { type: TOUR_TYPES.PLANNED, limit: PLANNED_TOURS_LIMIT }),
      ]),
    );
    // The latest recorded tour can be older than the window of the totals.
    let lastRecorded = recorded[0] ?? null;
    if (!lastRecorded) {
      [lastRecorded = null] = await withSession((current) =>
        client.listTours(current, { type: TOUR_TYPES.RECORDED, limit: 1 }),
      );
    }

    const state = await store.load();
    const baseline = !Array.isArray(state.recordedIds);
    const newRecorded = baseline ? [] : newTours(recorded, state.recordedIds);
    const newPlanned = baseline ? [] : newTours(planned, state.plannedIds);

    snapshot = {
      account: { userId: session.userId, displayName: session.displayName },
      recorded,
      planned,
      lastRecorded,
      refreshedAt,
    };
    if (baseline) {
      logger.info(`First sync: ${recorded.length} recorded tours, no event fired for them`);
    }
    return { snapshot, newRecorded, newPlanned };
  }

  return {
    /** Apply a (new) configuration: other credentials mean a new session. */
    setConfig(newConfig) {
      const credentialsChanged =
        !config || config.email !== newConfig.email || config.password !== newConfig.password;
      config = newConfig;
      if (credentialsChanged) {
        session = null;
        snapshot = null;
      }
    },

    /** Account known from the session, or from the last run (offline start). */
    async getAccount() {
      if (session) {
        return { userId: session.userId, displayName: session.displayName };
      }
      const state = await store.load();
      return state.account ?? null;
    },

    /** Check the credentials, resolve the account. */
    async testConnection() {
      session = null;
      await login();
      return { userId: session.userId, displayName: session.displayName };
    },

    /**
     * Fetch the tours: `{ snapshot, newRecorded, newPlanned }`, the new tours
     * being the ones not marked seen yet (none on the very first sync of an
     * account: a baseline). Concurrent calls (a poll and a scene action)
     * share the same request.
     */
    refresh() {
      if (!inFlight) {
        inFlight = doRefresh().finally(() => {
          inFlight = null;
        });
      }
      return inFlight;
    },

    /**
     * Remember the tours of a snapshot as seen: the next refreshes no longer
     * report them as new. Only the poll calls it, after firing the events, so
     * a refresh run by a scene action fires nothing and loses nothing.
     */
    async markSeen(seen) {
      const state = await store.load();
      if (state.account?.userId !== seen.account.userId) {
        return;
      }
      await store.save({
        ...state,
        recordedIds: remember(state.recordedIds, seen.recorded),
        plannedIds: remember(state.plannedIds, seen.planned),
      });
    },

    /** Last snapshot, or null before the first successful refresh. */
    get snapshot() {
      return snapshot;
    },
  };
}
