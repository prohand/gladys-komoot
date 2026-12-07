// -----------------------------------------------------------------------------
// Integration configuration.
//
// Filled in by the user in Gladys from the `config_schema` of
// `gladys-assistant-integration.json`. The SDK fetches it (`gladys.getConfig()`)
// and notifies every change (`gladys.onConfigUpdated()`): this module only
// applies the defaults and normalizes the received object, so the rest of the
// code never deals with `undefined` or numbers typed as strings.
// -----------------------------------------------------------------------------

// Komoot is a cloud API without a published quota: one refresh every few
// minutes is plenty for tours that are recorded a few times a week.
export const MIN_POLL_FREQUENCY = 300;
export const MAX_POLL_FREQUENCY = 86400;

// Defaults: they MUST match the `default` values of the manifest
// `config_schema` (checked by test/manifest.test.js).
export const DEFAULT_CONFIG = {
  email: '',
  password: '',
  // Seconds between two refreshes of the Komoot data. Gladys polls at most
  // once a minute: slower intervals are applied by skipping polls (see
  // createPoller in src/devices/index.js).
  poll_frequency: 900,
};

function clamp(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, number));
}

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    email: String(raw.email ?? DEFAULT_CONFIG.email).trim(),
    password: String(raw.password ?? DEFAULT_CONFIG.password),
    poll_frequency: clamp(
      raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency,
      MIN_POLL_FREQUENCY,
      MAX_POLL_FREQUENCY,
      DEFAULT_CONFIG.poll_frequency,
    ),
  };
}

/** True when the user filled in the credentials Komoot needs. */
export function hasCredentials(config) {
  return config.email.length > 0 && config.password.length > 0;
}
