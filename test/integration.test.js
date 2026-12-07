// End-to-end: the integration wired on the SDK's fake Gladys, with a Komoot
// client double (no network).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { KomootError } from '../src/komootClient.js';
import { createStore } from '../src/store.js';
import { SCENE_TRIGGERS } from '../src/triggers.js';
import { ACTIVITY_WIDGET } from '../src/widgets.js';
import { ACCOUNT, CREDENTIALS, apiTour, createFakeKomoot, setup } from './helpers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const FIFTEEN_MINUTES = 15 * 60 * 1000;

async function connected(options) {
  const env = setup(options);
  await env.gladys.connect();
  return env;
}

const accountDevice = (gladys) => gladys.fake.discoveredDevices[0];

test('on connection: the account device, its states and a healthy status', async () => {
  const komoot = createFakeKomoot({
    recorded: [apiTour({ name: 'Morning ride', sport: 'racebike' })],
  });
  const { gladys } = await connected({ komoot });
  assert.equal(gladys.fake.discoveredDevices.length, 1);
  assert.equal(accountDevice(gladys).name, `Komoot – ${ACCOUNT.displayName}`);
  const lastName = gladys.fake.states.find((s) =>
    s.device_feature_external_id.endsWith(':last_tour_name'),
  );
  assert.equal(lastName.text, 'Morning ride');
  assert.deepEqual(gladys.fake.connectionStatus, { connected: true });
  assert.ok(gladys.fake.widgetRefreshes.includes(ACTIVITY_WIDGET));
  assert.equal(gladys.fake.sceneEvents.length, 0, 'the first sync is a baseline: no event');
});

test('a new recorded tour fires tour_recorded once, with its details', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const komoot = createFakeKomoot({ recorded: [apiTour()] });
  const { gladys } = await connected({ komoot });
  const added = apiTour({ name: 'Gravel du dimanche', sport: 'mtb_easy', distance: 54321 });
  komoot.recorded.unshift(added);

  t.mock.timers.tick(FIFTEEN_MINUTES);
  assert.deepEqual(await gladys.fake.poll(accountDevice(gladys)), { success: true });
  assert.equal(gladys.fake.sceneEvents.length, 1);
  const [{ key, data }] = gladys.fake.sceneEvents;
  assert.equal(key, SCENE_TRIGGERS.TOUR_RECORDED);
  assert.equal(data.activity, 'cycling');
  assert.equal(data.name, 'Gravel du dimanche');
  assert.equal(data.distance_km, 54.32);
  assert.equal(data.tour_url, `https://www.komoot.com/tour/${added.id}`);

  t.mock.timers.tick(FIFTEEN_MINUTES);
  await gladys.fake.poll(accountDevice(gladys));
  assert.equal(gladys.fake.sceneEvents.length, 1, 'a tour fires once');
});

test('a new planned tour fires tour_planned', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const komoot = createFakeKomoot({ planned: [apiTour({ type: 'tour_planned' })] });
  const { gladys } = await connected({ komoot });
  komoot.planned.unshift(apiTour({ type: 'tour_planned', sport: 'jogging' }));
  t.mock.timers.tick(FIFTEEN_MINUTES);
  await gladys.fake.poll(accountDevice(gladys));
  assert.deepEqual(
    gladys.fake.sceneEvents.map((e) => [e.key, e.data.activity]),
    [[SCENE_TRIGGERS.TOUR_PLANNED, 'running']],
  );
});

test('event data only carries the keys the trigger declares', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const komoot = createFakeKomoot();
  const { gladys } = await connected({ komoot });
  komoot.recorded.unshift(apiTour());
  komoot.planned.unshift(apiTour({ type: 'tour_planned' }));
  t.mock.timers.tick(FIFTEEN_MINUTES);
  await gladys.fake.poll(accountDevice(gladys));
  assert.equal(gladys.fake.sceneEvents.length, 2);
  for (const { key, data } of gladys.fake.sceneEvents) {
    const trigger = manifest.scene_triggers.find((entry) => entry.key === key);
    const declared = [...trigger.fields, ...trigger.variables].map((entry) => entry.key);
    // A declared key absent from the data is null for the scene: every
    // variable is sent; extra keys would be dropped by the core.
    for (const variable of trigger.variables) {
      assert.ok(variable.key in data, `${key}: variable ${variable.key} is missing`);
    }
    for (const [dataKey, value] of Object.entries(data)) {
      assert.ok(
        declared.includes(dataKey),
        `${key}: ${dataKey} is not declared, the core drops it`,
      );
      assert.ok(
        value === null || typeof value !== 'object',
        `${key}: ${dataKey} must be a primitive`,
      );
    }
    const options = trigger.fields.find((f) => f.key === 'activity').options.map((o) => o.value);
    assert.ok(
      options.includes(data.activity),
      `${key}: activity "${data.activity}" is not an option`,
    );
  }
});

test('polls in between the refresh interval do not call Komoot', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const komoot = createFakeKomoot();
  const { gladys } = await connected({ komoot });
  const calls = komoot.listCalls;
  t.mock.timers.tick(60 * 1000);
  assert.deepEqual(await gladys.fake.poll(accountDevice(gladys)), { success: true });
  assert.equal(komoot.listCalls, calls);
});

test('a restart neither fires old tours again nor misses the ones recorded meanwhile', async () => {
  const store = createStore(null);
  const komoot = createFakeKomoot({ recorded: [apiTour()] });
  const first = await connected({ komoot, store });
  assert.equal(first.gladys.fake.sceneEvents.length, 0);
  await first.gladys.disconnect();

  // Recorded while the integration was stopped.
  komoot.recorded.unshift(apiTour({ name: 'While away' }));
  const second = await connected({ komoot, store });
  assert.deepEqual(
    second.gladys.fake.sceneEvents.map((e) => e.data.name),
    ['While away'],
  );
});

test('an expired token is renewed once, transparently', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const komoot = createFakeKomoot();
  const { gladys } = await connected({ komoot });
  const listTours = komoot.listTours;
  let refused = false;
  komoot.listTours = async (...args) => {
    if (!refused) {
      refused = true;
      throw new KomootError('Komoot answered HTTP 401', 401);
    }
    return listTours(...args);
  };
  t.mock.timers.tick(FIFTEEN_MINUTES);
  assert.deepEqual(await gladys.fake.poll(accountDevice(gladys)), { success: true });
  assert.equal(komoot.logins, 2);
});

test('a wrong password is reported in the status, with no device', async () => {
  const { gladys } = await connected({ config: { ...CREDENTIALS, password: 'wrong' } });
  assert.equal(gladys.fake.discoveredDevices.length, 0);
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.match(gladys.fake.connectionStatus.message.fr, /refusé/);
  assert.ok(gladys.fake.connectionStatus.message.de && gladys.fake.connectionStatus.message.es);
});

test('missing credentials are reported without calling Komoot', async () => {
  const komoot = createFakeKomoot();
  const { gladys } = await connected({ config: {}, komoot });
  assert.equal(komoot.logins, 0);
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.match(gladys.fake.connectionStatus.message.en, /email and password/);
});

test('Komoot down: the poll fails, the device known from the last run stays', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const store = createStore(null);
  const komoot = createFakeKomoot();
  await connected({ komoot, store });
  komoot.fail = new KomootError('Komoot is unreachable: ECONNRESET', 0);

  const { gladys } = await connected({ komoot, store });
  assert.equal(gladys.fake.discoveredDevices.length, 1, 'published from the stored account');
  assert.match(gladys.fake.connectionStatus.message.en, /unreachable/);
  t.mock.timers.tick(FIFTEEN_MINUTES);
  const ack = await gladys.fake.poll(accountDevice(gladys));
  assert.equal(ack.success, false);
});

test('fixed credentials in the config reconnect right away', async () => {
  const komoot = createFakeKomoot();
  const { gladys } = await connected({ config: { ...CREDENTIALS, password: 'wrong' }, komoot });
  await gladys.fake.configUpdated(CREDENTIALS);
  assert.deepEqual(gladys.fake.connectionStatus, { connected: true });
  assert.equal(gladys.fake.discoveredDevices.length, 1);
});

test('the scan publishes the account device', async () => {
  const { gladys } = await connected();
  await gladys.fake.scanRequest();
  assert.equal(gladys.fake.discoveredDevices.length, 1);
});

test('test_connection names the account and its year', async () => {
  const komoot = createFakeKomoot({ recorded: [apiTour({ distance: 10000 })] });
  const { gladys } = await connected({ komoot });
  const ack = await gladys.fake.action('test_connection', {});
  assert.equal(ack.success, true);
  assert.equal(ack.data.message.en, 'Connected as Jane: 1 tours, 10 km this year.');
  assert.equal(ack.data.message.fr, 'Connecté en tant que Jane : 1 sorties, 10 km cette année.');
});

test('test_connection fails with a readable message on a wrong password', async () => {
  const { gladys } = await connected({ config: { ...CREDENTIALS, password: 'wrong' } });
  const ack = await gladys.fake.action('test_connection', {});
  assert.equal(ack.success, false);
  assert.match(ack.error, /refused/);
});
