import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createStore } from '../src/store.js';
import { apiTour, createFakeKomoot, setup } from './helpers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const outputsOf = (key) =>
  manifest.scene_actions.find((entry) => entry.key === key).outputs.map((o) => o.key);

function assertDeclaredOutputs(key, outputs) {
  for (const outputKey of Object.keys(outputs)) {
    assert.ok(outputsOf(key).includes(outputKey), `${key}: output ${outputKey} is not declared`);
  }
}

// NOW is Wednesday 10 June 2026 (see helpers.js).
const ride = apiTour({
  name: 'Col du Galibier',
  sport: 'racebike',
  date: new Date(2026, 5, 9, 8).toISOString(),
  distance: 80000,
  duration: 4 * 3600,
  time_in_motion: 4 * 3600,
  elevation_up: 2100,
});
const hike = apiTour({
  name: 'Lac Blanc',
  sport: 'hike',
  date: new Date(2026, 5, 3, 8).toISOString(),
  distance: 12000,
  duration: 5 * 3600,
  elevation_up: 900,
});
const winter = apiTour({
  sport: 'skitour',
  date: new Date(2026, 1, 3, 8).toISOString(),
  distance: 9000,
  duration: 3 * 3600,
  elevation_up: 1200,
});

async function connected(recorded = [ride, hike, winter]) {
  const komoot = createFakeKomoot({ recorded: [...recorded] });
  const env = setup({ komoot, store: createStore(null) });
  await env.gladys.connect();
  return env;
}

test('refresh_tours refreshes now and returns the declared outputs', async () => {
  const { gladys, komoot } = await connected();
  const calls = komoot.listCalls;
  const ack = await gladys.fake.sceneAction('refresh_tours', {});
  assert.equal(ack.success, true);
  assert.ok(komoot.listCalls > calls, 'Komoot was called');
  assert.deepEqual(ack.data.outputs, {
    new_tours: 0,
    last_tour_name: 'Col du Galibier',
    last_tour_distance_km: 80,
    week_distance_km: 80,
    year_distance_km: 101,
  });
  assertDeclaredOutputs('refresh_tours', ack.data.outputs);
});

test('refresh_tours never fires an event: the next poll does', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const { gladys, komoot } = await connected();
  komoot.recorded.unshift(apiTour({ name: 'Fresh one' }));
  const ack = await gladys.fake.sceneAction('refresh_tours', {});
  assert.equal(ack.data.outputs.new_tours, 1);
  assert.equal(gladys.fake.sceneEvents.length, 0, 'no event from an action (no scene loop)');

  t.mock.timers.tick(15 * 60 * 1000);
  await gladys.fake.poll(gladys.fake.discoveredDevices[0]);
  assert.deepEqual(
    gladys.fake.sceneEvents.map((e) => e.data.name),
    ['Fresh one'],
  );
});

test('get_last_tour returns the latest tour, of an activity when asked', async () => {
  const { gladys } = await connected();
  const any = await gladys.fake.sceneAction('get_last_tour', { activity: 'any' });
  assert.equal(any.data.outputs.found, true);
  assert.equal(any.data.outputs.name, 'Col du Galibier');
  assert.equal(any.data.outputs.activity, 'road_cycling');
  assert.equal(any.data.outputs.average_speed, 20);
  assertDeclaredOutputs('get_last_tour', any.data.outputs);

  const hiking = await gladys.fake.sceneAction('get_last_tour', { activity: 'hiking' });
  assert.equal(hiking.data.outputs.name, 'Lac Blanc');
  assert.equal(hiking.data.outputs.elevation_up, 900);
});

test('get_last_tour reports a missing tour through its output, not an error', async () => {
  const { gladys } = await connected();
  const ack = await gladys.fake.sceneAction('get_last_tour', { activity: 'running' });
  assert.deepEqual(ack, { success: true, data: { outputs: { found: false } } });
});

test('get_last_tour finds a tour older than the current year', async () => {
  const old = apiTour({ name: 'Last summer', date: new Date(2025, 7, 1).toISOString() });
  const { gladys } = await connected([old]);
  const ack = await gladys.fake.sceneAction('get_last_tour', {});
  assert.equal(ack.data.outputs.name, 'Last summer');
});

test('get_statistics adds up the chosen period and activity', async () => {
  const { gladys } = await connected();
  const week = await gladys.fake.sceneAction('get_statistics', { period: 'week' });
  assert.deepEqual(week.data.outputs, {
    tours: 1,
    distance_km: 80,
    duration_minutes: 240,
    elevation_up: 2100,
  });
  assertDeclaredOutputs('get_statistics', week.data.outputs);

  const month = await gladys.fake.sceneAction('get_statistics', {
    period: 'month',
    activity: 'any',
  });
  assert.equal(month.data.outputs.tours, 2);
  const yearWinter = await gladys.fake.sceneAction('get_statistics', {
    period: 'year',
    activity: 'winter',
  });
  assert.deepEqual(yearWinter.data.outputs, {
    tours: 1,
    distance_km: 9,
    duration_minutes: 180,
    elevation_up: 1200,
  });
});

test('a scene action fails (and only it) when Komoot cannot be reached', async () => {
  const komoot = createFakeKomoot();
  komoot.fail = new Error('down');
  const { gladys } = setup({ komoot, store: createStore(null) });
  await gladys.connect();
  const ack = await gladys.fake.sceneAction('get_statistics', { period: 'week' });
  assert.equal(ack.success, false);
});
