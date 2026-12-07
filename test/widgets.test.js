import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createStore } from '../src/store.js';
import { ACTIVITY_WIDGET, WIDGET_ACTIONS, buildActivityContent } from '../src/widgets.js';
import { ACCOUNT, CREDENTIALS, NOW, apiTour, createFakeKomoot, setup, tour } from './helpers.js';

const request = { settings: {}, language: 'fr', units: 'metric' };

async function connected(options = {}) {
  const env = setup({ store: createStore(null), ...options });
  await env.gladys.connect();
  return env;
}

const ofType = (content, type) => content.components.filter((c) => c.type === type);

test('the widget shows the totals, the latest tours and a refresh button', async () => {
  const komoot = createFakeKomoot({
    recorded: Array.from({ length: 8 }, (_, i) =>
      apiTour({
        name: `Sortie ${i}`,
        distance: 12345,
        date: new Date(2026, 5, 9 - i).toISOString(),
      }),
    ),
  });
  const { gladys } = await connected({ komoot });
  const ack = await gladys.fake.widgetGet(ACTIVITY_WIDGET, request);
  assert.equal(ack.success, true);
  const { content } = ack.data;
  // [] = rendered exactly as sent: nothing dropped, truncated or over budget.
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(ofType(content, 'value').length, 4);
  const [list] = ofType(content, 'card-list');
  assert.equal(list.items.length, 5);
  assert.equal(list.items[0].title, 'Sortie 0');
  assert.match(list.items[0].links[0].url, /^https:\/\/www\.komoot\.com\/tour\//);
  assert.match(list.items[0].subtitle.fr, /^12,3 km · 1 h 03 · ↑ 456 m$/);
  const [button] = ofType(content, 'button');
  assert.equal(button.action.key, WIDGET_ACTIONS.REFRESH);
});

test('every text of the widget is in the four languages', () => {
  const content = buildActivityContent({
    account: ACCOUNT,
    recorded: [tour({ sport: 'skitour' })],
    planned: [],
    lastRecorded: null,
    refreshedAt: NOW,
  });
  const texts = [];
  JSON.stringify(content, (key, value) => {
    if (value && typeof value === 'object' && 'en' in value) texts.push(value);
    return value;
  });
  assert.ok(texts.length > 5);
  for (const text of texts) {
    for (const lang of ['en', 'fr', 'de', 'es']) {
      assert.ok(text[lang], `missing ${lang} in ${JSON.stringify(text)}`);
    }
  }
});

test('the widget follows the unit system of the user', () => {
  const content = buildActivityContent(
    {
      account: ACCOUNT,
      recorded: [tour({ date: new Date(2026, 5, 9).toISOString(), distance: 16093.44 })],
      planned: [],
      lastRecorded: null,
      refreshedAt: NOW,
    },
    { units: 'us' },
  );
  const [week] = ofType(content, 'value');
  assert.deepEqual([week.value, week.unit], [10, 'mi']);
  assert.deepEqual(validateWidgetContent(content), []);
});

test('an account without tour gets a valid empty state', () => {
  const content = buildActivityContent({
    account: ACCOUNT,
    recorded: [],
    planned: [],
    lastRecorded: null,
    refreshedAt: NOW,
  });
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(ofType(content, 'card-list').length, 0);
  assert.equal(ofType(content, 'text').length, 1);
});

test('without credentials, the widget says what to do', async () => {
  const { gladys } = await connected({ config: {} });
  const { data } = await gladys.fake.widgetGet(ACTIVITY_WIDGET, request);
  assert.deepEqual(validateWidgetContent(data.content), []);
  assert.match(data.content.components[0].text.fr, /configuration/);
});

test('with Komoot down, the widget explains instead of failing', async () => {
  const komoot = createFakeKomoot();
  komoot.fail = new Error('down');
  const { gladys } = await connected({ komoot, config: CREDENTIALS });
  const ack = await gladys.fake.widgetGet(ACTIVITY_WIDGET, request);
  assert.equal(ack.success, true);
  assert.deepEqual(validateWidgetContent(ack.data.content), []);
  assert.match(ack.data.content.components[0].text.en, /unavailable/);
});

test('the refresh button refreshes Komoot and answers a short toast', async () => {
  const komoot = createFakeKomoot();
  const { gladys } = await connected({ komoot });
  const calls = komoot.listCalls;
  const ack = await gladys.fake.widgetAction(
    ACTIVITY_WIDGET,
    WIDGET_ACTIONS.REFRESH,
    {},
    { settings: {} },
  );
  assert.equal(ack.success, true);
  assert.ok(komoot.listCalls > calls);
  for (const text of Object.values(ack.data.message)) {
    assert.ok(text.length <= 200);
  }
});

test('an unknown widget action fails, so the user sees the error', async () => {
  const { gladys } = await connected();
  const ack = await gladys.fake.widgetAction(ACTIVITY_WIDGET, 'nope', {}, { settings: {} });
  assert.equal(ack.success, false);
});
