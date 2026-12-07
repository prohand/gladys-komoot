// -----------------------------------------------------------------------------
// Small JSON store under /data, the only writable volume of the container
// (the rootfs is read-only).
//
// It remembers the tours already seen, so a restart neither fires the "new
// tour" triggers again for old tours nor misses the tours recorded while the
// integration was stopped. A failing disk only degrades to memory.
// -----------------------------------------------------------------------------

import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'store' });

export const DEFAULT_STATE_FILE = path.join(process.env.KOMOOT_DATA_DIR ?? '/data', 'state.json');

/**
 * @param {string | null} file JSON file, or null for a memory-only store (tests).
 */
export function createStore(file = DEFAULT_STATE_FILE) {
  let cache;

  return {
    async load() {
      if (cache !== undefined) {
        return cache;
      }
      cache = {};
      if (file) {
        try {
          cache = JSON.parse(await readFile(file, 'utf8'));
        } catch (err) {
          if (err.code !== 'ENOENT') {
            logger.warn(`Could not read ${file}, starting from an empty state: ${err.message}`);
          }
        }
      }
      return cache;
    },

    async save(state) {
      cache = state;
      if (!file) {
        return;
      }
      try {
        await mkdir(path.dirname(file), { recursive: true });
        // Write then rename: a crash mid-write never leaves a truncated file.
        const tmp = `${file}.tmp`;
        await writeFile(tmp, JSON.stringify(state));
        await rename(tmp, file);
      } catch (err) {
        logger.warn(`Could not write ${file}, keeping the state in memory: ${err.message}`);
      }
    },
  };
}
