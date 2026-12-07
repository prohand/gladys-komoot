import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createKomootClient, KomootError, normalizeTour, tourUrl } from '../src/komootClient.js';
import { apiTour, daysAgo } from './helpers.js';

const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });
const decodeBasic = (header) => Buffer.from(header.replace('Basic ', ''), 'base64').toString();

test('login exchanges the email and password for the user id and a token', async () => {
  const calls = [];
  const client = createKomootClient({
    fetch: async (url, options) => {
      calls.push({ url, options });
      return json({ username: '42', password: 'tok', user: { displayname: 'Jane' } });
    },
  });
  const session = await client.login('jane+k@example.com', 'secret');
  assert.deepEqual(session, { userId: '42', token: 'tok', displayName: 'Jane' });
  assert.equal(calls[0].url, 'https://api.komoot.de/v006/account/email/jane%2Bk%40example.com/');
  assert.equal(decodeBasic(calls[0].options.headers.Authorization), 'jane+k@example.com:secret');
});

test('a refused login is an auth error that never shows the email', async () => {
  const client = createKomootClient({ fetch: async () => json({}, 401) });
  await assert.rejects(client.login('jane@example.com', 'bad'), (err) => {
    assert.ok(err instanceof KomootError);
    assert.equal(err.isAuthError, true);
    assert.ok(!err.message.includes('jane'));
    return true;
  });
});

test('a network failure is not an auth error', async () => {
  const client = createKomootClient({
    fetch: async () => {
      throw new Error('ECONNRESET');
    },
  });
  await assert.rejects(client.login('a@b.c', 'x'), (err) => err.isAuthError === false);
});

test('listTours authenticates with the token and sorts the newest first', async () => {
  let request;
  const client = createKomootClient({
    fetch: async (url, options) => {
      request = { url: new URL(url), options };
      return json({ _embedded: { tours: [apiTour()] }, page: { totalPages: 1 } });
    },
  });
  const tours = await client.listTours(
    { userId: '42', token: 'tok' },
    { type: 'tour_recorded', limit: 5 },
  );
  assert.equal(tours.length, 1);
  assert.equal(request.url.pathname, '/v007/users/42/tours/');
  assert.equal(request.url.searchParams.get('type'), 'tour_recorded');
  assert.equal(request.url.searchParams.get('sort_field'), 'date');
  assert.equal(request.url.searchParams.get('sort_direction'), 'desc');
  assert.equal(request.url.searchParams.get('limit'), '5');
  assert.equal(decodeBasic(request.options.headers.Authorization), '42:tok');
});

test('listTours pages until the tours get older than `since`', async () => {
  const pages = [
    Array.from({ length: 100 }, (_, i) => apiTour({ date: daysAgo(i / 10).toISOString() })),
    [apiTour({ date: daysAgo(11).toISOString() }), apiTour({ date: daysAgo(40).toISOString() })],
    [apiTour({ date: daysAgo(50).toISOString() })],
  ];
  const requested = [];
  const client = createKomootClient({
    fetch: async (url) => {
      const page = Number(new URL(url).searchParams.get('page'));
      requested.push(page);
      return json({ _embedded: { tours: pages[page] }, page: { totalPages: 3 } });
    },
  });
  const tours = await client.listTours(
    { userId: '1', token: 't' },
    {
      type: 'tour_recorded',
      since: daysAgo(30),
    },
  );
  assert.equal(tours.length, 101);
  assert.deepEqual(requested, [0, 1], 'the third page is never read');
});

test('an empty account lists no tour', async () => {
  const client = createKomootClient({ fetch: async () => json({ page: { totalPages: 0 } }) });
  assert.deepEqual(
    await client.listTours({ userId: '1', token: 't' }, { type: 'tour_planned' }),
    [],
  );
});

test('normalizeTour keeps numbers numeric and names every tour', () => {
  const tour = normalizeTour({
    id: 7,
    sport: 'mtb',
    date: '2026-01-01T00:00:00Z',
    distance: '1000',
  });
  assert.equal(tour.id, '7');
  assert.equal(tour.name, 'Tour 7');
  assert.equal(tour.distance, 1000);
  assert.equal(tour.elevationUp, 0);
  assert.equal(tourUrl(tour.id), 'https://www.komoot.com/tour/7');
});
