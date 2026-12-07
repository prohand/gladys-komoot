import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createStore } from '../src/store.js';

test('the store persists its state across restarts', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'komoot-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'sub', 'state.json');
  await createStore(file).save({ recordedIds: ['1'] });
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), { recordedIds: ['1'] });
  assert.deepEqual(await createStore(file).load(), { recordedIds: ['1'] });
});

test('a missing file is an empty state', async () => {
  assert.deepEqual(await createStore('/nonexistent-dir/state.json').load(), {});
});

test('an unwritable disk degrades to memory', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'komoot-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  // A file where a directory is expected: every write fails (ENOTDIR).
  await writeFile(path.join(dir, 'file'), '');
  const store = createStore(path.join(dir, 'file', 'state.json'));
  await store.save({ a: 1 });
  assert.deepEqual(await store.load(), { a: 1 });
});
