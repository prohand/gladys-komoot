import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  DEVICE_BLUEPRINTS,
  buildDiscoveredDevices,
  buildStates,
  createPoller,
  findBlueprintByDevice,
} from '../src/devices/index.js';
import { FEATURES, komootAccount } from '../src/devices/account.js';
import { ACCOUNT, NOW, tour } from './helpers.js';

const gladys = createFakeGladys();

const snapshotOf = (recorded, lastRecorded = recorded[0] ?? null) => ({
  account: ACCOUNT,
  recorded,
  planned: [],
  lastRecorded,
  refreshedAt: NOW,
});

test('no device is discovered before the account is known', () => {
  assert.deepEqual(buildDiscoveredDevices(gladys, null), []);
});

test('Gladys accepts the discovery payload', async () => {
  // The SDK fake checks it like the host API: external_id prefix, known
  // category/type/unit, poll_frequency, and the NOT NULL feature columns.
  const fresh = createFakeGladys();
  await fresh.publishDiscoveredDevices(buildDiscoveredDevices(fresh, ACCOUNT));
  assert.equal(fresh.fake.discoveredDevices.length, DEVICE_BLUEPRINTS.length);
});

test('every feature carries the columns Gladys needs to create it', () => {
  for (const device of buildDiscoveredDevices(gladys, ACCOUNT)) {
    for (const feature of device.features) {
      const where = `${device.name} / ${feature.name}`;
      assert.ok(typeof feature.name === 'string' && feature.name.length > 0, `${where}: name`);
      assert.ok(Number.isFinite(feature.min), `${where}: min`);
      assert.ok(Number.isFinite(feature.max), `${where}: max`);
      assert.ok(feature.min <= feature.max, `${where}: min must not exceed max`);
      assert.equal(feature.read_only, true, `${where}: Komoot is read-only`);
      assert.equal(typeof feature.has_feedback, 'boolean', `${where}: has_feedback`);
    }
  }
});

test('the device is keyed on the Komoot user id, never on the name', () => {
  const device = komootAccount.buildDevice(gladys, ACCOUNT);
  assert.equal(device.external_id, gladys.externalIds('account', ACCOUNT.userId).device);
  const renamed = komootAccount.buildDevice(gladys, { ...ACCOUNT, displayName: 'Jane D.' });
  assert.equal(renamed.external_id, device.external_id);
  assert.equal(renamed.name, 'Komoot – Jane D.');
});

test('the device is polled every minute, throttled by the poller', () => {
  const device = komootAccount.buildDevice(gladys, ACCOUNT);
  assert.equal(device.should_poll, true);
  assert.equal(device.poll_frequency, DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
});

test('the states cover the last tour and the totals, and Gladys accepts them', async () => {
  const last = tour({
    name: 'Tour du lac',
    date: new Date(2026, 5, 9).toISOString(),
    distance: 42195,
    duration: 3 * 3600,
    time_in_motion: 3 * 3600,
    elevation_up: 321.6,
  });
  const older = tour({ date: new Date(2026, 2, 1).toISOString(), distance: 10000, duration: 3600 });
  const fresh = createFakeGladys();
  await fresh.publishStates(buildStates(fresh, snapshotOf([last, older])));
  const value = (key) => fresh.fake.lastState(komootAccount.featureExternalId(fresh, ACCOUNT, key));
  assert.equal(value(FEATURES.LAST_TOUR_DISTANCE), 42.2);
  assert.equal(value(FEATURES.LAST_TOUR_DURATION), 180);
  assert.equal(value(FEATURES.LAST_TOUR_ELEVATION_UP), 322);
  assert.equal(value(FEATURES.LAST_TOUR_SPEED), 14.1);
  assert.equal(value(FEATURES.WEEK_DISTANCE), 42.2);
  assert.equal(value(FEATURES.MONTH_DISTANCE), 42.2);
  assert.equal(value(FEATURES.YEAR_DISTANCE), 52.2);
  assert.equal(value(FEATURES.YEAR_TOURS), 2);
  assert.equal(value(FEATURES.YEAR_DURATION), 4);
  const name = fresh.fake.states.find((s) =>
    s.device_feature_external_id.endsWith(':last_tour_name'),
  );
  assert.equal(name.text, 'Tour du lac');
});

test('an account without tour publishes zero totals and no last tour', () => {
  const states = buildStates(gladys, snapshotOf([], null));
  assert.ok(states.every((s) => s.state === 0));
  assert.ok(!states.some((s) => s.device_feature_external_id.includes('last_tour')));
});

test('findBlueprintByDevice routes the account device back to its blueprint', () => {
  const external_id = komootAccount.deviceExternalId(gladys, ACCOUNT);
  assert.equal(findBlueprintByDevice(gladys, ACCOUNT, { external_id }), komootAccount);
  assert.equal(findBlueprintByDevice(gladys, ACCOUNT, { external_id: 'nope' }), undefined);
  assert.equal(findBlueprintByDevice(gladys, null, { external_id }), undefined);
});

test('the poller is due at the interval of the config, with a small tolerance', (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const poller = createPoller();
  assert.equal(poller.isDue(900), true, 'due before the first read');
  poller.markDone();
  t.mock.timers.tick(14 * 60 * 1000);
  assert.equal(poller.isDue(900), false);
  t.mock.timers.tick(60 * 1000 - 50);
  assert.equal(poller.isDue(900), true, "Gladys' tick may land a little early");
});
