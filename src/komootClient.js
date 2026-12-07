// -----------------------------------------------------------------------------
// Komoot API client.
//
// Komoot has no public API for personal data: this uses the same API as its
// mobile apps (api.komoot.de), as the open-source Komoot clients do.
//   1. GET /v006/account/email/<email>/ with HTTP Basic (email, password)
//      answers the user id (`username`) and an API token (`password`).
//   2. Every other call uses HTTP Basic (user id, token).
// The token is kept in memory only: the password never leaves the config and
// none of them is ever logged.
//
// `fetch` is injectable so the tests never touch the network.
// -----------------------------------------------------------------------------

export const KOMOOT_API_URL = 'https://api.komoot.de';
export const KOMOOT_WEB_URL = 'https://www.komoot.com';

export const TOUR_TYPES = {
  RECORDED: 'tour_recorded',
  PLANNED: 'tour_planned',
};

const REQUEST_TIMEOUT_MS = 15_000;
// The list endpoint answers 100 tours at most per page.
const PAGE_SIZE = 100;
// Safety net for a very active account: never page further than this.
const MAX_PAGES = 10;

/** Error carrying the HTTP status, so callers can tell a bad password apart. */
export class KomootError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'KomootError';
    this.status = status;
  }

  get isAuthError() {
    return this.status === 401 || this.status === 403;
  }
}

function basicAuth(user, secret) {
  return `Basic ${Buffer.from(`${user}:${secret}`).toString('base64')}`;
}

/** Public web page of a tour, opened from the widget and the scenes. */
export function tourUrl(tourId) {
  return `${KOMOOT_WEB_URL}/tour/${encodeURIComponent(tourId)}`;
}

/**
 * Keep only what the integration uses from a tour of the API, with numbers
 * that are always numbers.
 */
export function normalizeTour(raw) {
  const number = (value) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  };
  return {
    id: String(raw.id),
    type: raw.type,
    name: typeof raw.name === 'string' && raw.name.length > 0 ? raw.name : `Tour ${raw.id}`,
    sport: typeof raw.sport === 'string' ? raw.sport : 'other',
    date: raw.date,
    distance: number(raw.distance), // meters
    duration: number(raw.duration), // seconds
    timeInMotion: number(raw.time_in_motion), // seconds
    elevationUp: number(raw.elevation_up), // meters
    elevationDown: number(raw.elevation_down), // meters
  };
}

export function createKomootClient({ fetch: fetchImpl = globalThis.fetch } = {}) {
  async function request(path, authorization, query = {}) {
    const url = new URL(path, KOMOOT_API_URL);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
    let response;
    try {
      response = await fetchImpl(url.toString(), {
        headers: { Authorization: authorization, Accept: 'application/hal+json' },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (err) {
      throw new KomootError(`Komoot is unreachable: ${err.message}`, 0);
    }
    if (!response.ok) {
      // The URL is never part of the message: the login one holds the email.
      throw new KomootError(`Komoot answered HTTP ${response.status}`, response.status);
    }
    return response.json();
  }

  return {
    /**
     * Exchange the email and password for the user id and an API token.
     * @returns {Promise<{ userId: string, token: string, displayName: string }>}
     */
    async login(email, password) {
      const body = await request(
        `/v006/account/email/${encodeURIComponent(email)}/`,
        basicAuth(email, password),
      );
      if (!body?.username || !body?.password) {
        throw new KomootError('Unexpected login answer from Komoot', 500);
      }
      return {
        userId: String(body.username),
        token: String(body.password),
        displayName: body.user?.displayname || String(body.username),
      };
    },

    /**
     * Tours of the account, newest first.
     * @param {{ userId: string, token: string }} session
     * @param {{ type: string, limit?: number, since?: Date }} options
     *   `since`: page until the tours get older than this date.
     *   `limit`: stop after this many tours (one page when `since` is absent).
     */
    async listTours(session, { type, limit = PAGE_SIZE, since } = {}) {
      const tours = [];
      const pageSize = Math.min(limit, PAGE_SIZE);
      for (let page = 0; page < MAX_PAGES; page += 1) {
        const body = await request(
          `/v007/users/${encodeURIComponent(session.userId)}/tours/`,
          basicAuth(session.userId, session.token),
          { type, sort_field: 'date', sort_direction: 'desc', limit: pageSize, page },
        );
        const items = (body?._embedded?.tours ?? []).map(normalizeTour);
        let reachedSince = false;
        for (const tour of items) {
          if (since && new Date(tour.date) < since) {
            reachedSince = true;
            break;
          }
          tours.push(tour);
        }
        const totalPages = Number(body?.page?.totalPages ?? 1);
        const done =
          reachedSince ||
          items.length < pageSize ||
          page + 1 >= totalPages ||
          (!since && tours.length >= limit);
        if (done) {
          break;
        }
      }
      return since ? tours : tours.slice(0, limit);
    },
  };
}
