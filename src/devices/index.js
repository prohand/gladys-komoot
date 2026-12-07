// -----------------------------------------------------------------------------
// Device registry.
//
// Komoot exposes one device type, the account (./account.js). The registry
// keeps the template's shape so another type (a planned-tours device…) can be
// added next to it. Each blueprint exposes:
//   - key                                 : short identifier (used in logs)
//   - deviceExternalId(gladys, account)   : the device external_id (dispatch)
//   - buildDevice(gladys, account)        : the discovery payload. Every
//     feature carries `name`, `min`, `max`, `read_only` and `has_feedback`
//   - buildStates(gladys, account, snapshot): the states of its features
//   - sceneTriggers                       : keys of the manifest
//     `scene_triggers` the integration fires for it
// -----------------------------------------------------------------------------

import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { komootAccount } from './account.js';

export const DEVICE_BLUEPRINTS = [komootAccount];

// Every scene trigger key the integration fires: each one must be declared in
// the manifest `scene_triggers` field, or the core answers 404 (see the tests).
export const SCENE_TRIGGER_KEYS = [
  ...new Set(DEVICE_BLUEPRINTS.flatMap((bp) => bp.sceneTriggers ?? [])),
];

/**
 * Discovery payload: nothing until the account is known (first login).
 */
export function buildDiscoveredDevices(gladys, account) {
  if (!account) {
    return [];
  }
  return DEVICE_BLUEPRINTS.map((bp) => bp.buildDevice(gladys, account));
}

/** States of every device, from a refreshed snapshot. */
export function buildStates(gladys, snapshot) {
  return DEVICE_BLUEPRINTS.flatMap((bp) => bp.buildStates(gladys, snapshot.account, snapshot));
}

/**
 * Find the blueprint that owns a device, from its external_id.
 */
export function findBlueprintByDevice(gladys, account, device) {
  if (!account) {
    return undefined;
  }
  return DEVICE_BLUEPRINTS.find(
    (bp) => bp.deviceExternalId(gladys, account) === device.external_id,
  );
}

// Gladys' poll ticks drift by a few milliseconds: a read due within the next
// half-minute runs now, so a 900 s interval does not slip to 960 s.
const POLL_TOLERANCE_MS = DEVICE_POLL_FREQUENCIES.EVERY_MINUTES / 2;

/**
 * Create the poll throttle: Gladys polls the device once a minute, the user
 * chose a slower refresh interval (`poll_frequency` config, in seconds).
 *
 * `isDue(pollFrequencySeconds)` says whether a refresh is due now;
 * `markDone()` records a successful one (a failed one is retried at the next
 * poll). A refresh run by another path (scene action, widget button) counts
 * too, so the account is not read twice in a row.
 */
export function createPoller() {
  let lastRead;
  return {
    isDue(pollFrequencySeconds) {
      return (
        lastRead === undefined ||
        Date.now() - lastRead >= pollFrequencySeconds * 1000 - POLL_TOLERANCE_MS
      );
    },
    markDone() {
      lastRead = Date.now();
    },
  };
}
