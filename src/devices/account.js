// -----------------------------------------------------------------------------
// Device type: KOMOOT ACCOUNT
//
// One device per Komoot account, keyed on the Komoot user id (never on the
// email or the display name, which the user can change). Read-only sensors:
// the last recorded tour, and the totals of the week, the month and the year.
// Refreshed by polling (see createPoller in ./index.js).
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { PERIODS, averageSpeedKmh, metersToKm, periodTotals, secondsToMinutes } from '../stats.js';
import { SCENE_TRIGGERS } from '../triggers.js';

const DEVICE_TYPE = 'account';

// Feature keys are part of the external ids: never rename one.
export const FEATURES = {
  LAST_TOUR_NAME: 'last_tour_name',
  LAST_TOUR_DISTANCE: 'last_tour_distance',
  LAST_TOUR_DURATION: 'last_tour_duration',
  LAST_TOUR_ELEVATION_UP: 'last_tour_elevation_up',
  LAST_TOUR_SPEED: 'last_tour_speed',
  WEEK_DISTANCE: 'week_distance',
  MONTH_DISTANCE: 'month_distance',
  YEAR_DISTANCE: 'year_distance',
  YEAR_TOURS: 'year_tours',
  YEAR_ELEVATION_UP: 'year_elevation_up',
  YEAR_DURATION: 'year_duration',
};

const sensor = (name, key, category, type, unit, min, max) => ({
  name,
  key,
  category,
  type,
  unit,
  min,
  max,
  read_only: true,
  has_feedback: false,
  keep_history: true,
});

const { SENSOR } = DEVICE_FEATURE_TYPES;
const C = DEVICE_FEATURE_CATEGORIES;
const U = DEVICE_FEATURE_UNITS;

const FEATURE_SPECS = [
  {
    name: 'Last tour',
    key: FEATURES.LAST_TOUR_NAME,
    category: C.TEXT,
    type: DEVICE_FEATURE_TYPES.TEXT.TEXT,
    min: 0,
    max: 0,
    read_only: true,
    has_feedback: false,
    keep_history: false,
  },
  sensor(
    'Last tour distance',
    FEATURES.LAST_TOUR_DISTANCE,
    C.DISTANCE_SENSOR,
    SENSOR.DECIMAL,
    U.KM,
    0,
    10000,
  ),
  sensor(
    'Last tour duration',
    FEATURES.LAST_TOUR_DURATION,
    C.DURATION,
    DEVICE_FEATURE_TYPES.DURATION.INTEGER,
    U.MINUTES,
    0,
    100000,
  ),
  sensor(
    'Last tour elevation gain',
    FEATURES.LAST_TOUR_ELEVATION_UP,
    C.DISTANCE_SENSOR,
    SENSOR.INTEGER,
    U.M,
    0,
    20000,
  ),
  sensor(
    'Last tour average speed',
    FEATURES.LAST_TOUR_SPEED,
    C.SPEED_SENSOR,
    DEVICE_FEATURE_TYPES.SPEED_SENSOR.DECIMAL,
    U.KILOMETER_PER_HOUR,
    0,
    200,
  ),
  sensor(
    'Distance this week',
    FEATURES.WEEK_DISTANCE,
    C.DISTANCE_SENSOR,
    SENSOR.DECIMAL,
    U.KM,
    0,
    100000,
  ),
  sensor(
    'Distance this month',
    FEATURES.MONTH_DISTANCE,
    C.DISTANCE_SENSOR,
    SENSOR.DECIMAL,
    U.KM,
    0,
    100000,
  ),
  sensor(
    'Distance this year',
    FEATURES.YEAR_DISTANCE,
    C.DISTANCE_SENSOR,
    SENSOR.DECIMAL,
    U.KM,
    0,
    100000,
  ),
  // A count: no unit.
  sensor(
    'Tours this year',
    FEATURES.YEAR_TOURS,
    C.COUNTER_SENSOR,
    SENSOR.INTEGER,
    undefined,
    0,
    100000,
  ),
  sensor(
    'Elevation gain this year',
    FEATURES.YEAR_ELEVATION_UP,
    C.DISTANCE_SENSOR,
    SENSOR.INTEGER,
    U.M,
    0,
    10000000,
  ),
  sensor(
    'Time out this year',
    FEATURES.YEAR_DURATION,
    C.DURATION,
    DEVICE_FEATURE_TYPES.DURATION.DECIMAL,
    U.HOURS,
    0,
    100000,
  ),
];

function ids(gladys, account) {
  return gladys.externalIds(DEVICE_TYPE, account.userId);
}

export const komootAccount = {
  key: DEVICE_TYPE,

  // Scene triggers this device fires (checked against the manifest by the tests).
  sceneTriggers: Object.values(SCENE_TRIGGERS),

  deviceExternalId(gladys, account) {
    return ids(gladys, account).device;
  },

  featureExternalId(gladys, account, featureKey) {
    return ids(gladys, account).feature(featureKey);
  },

  buildDevice(gladys, account) {
    const deviceIds = ids(gladys, account);
    return {
      name: `Komoot – ${account.displayName}`,
      external_id: deviceIds.device,
      // Polled once a minute at most by Gladys; the user's refresh interval is
      // applied by createPoller (./index.js), which skips the polls in between.
      should_poll: true,
      poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
      features: FEATURE_SPECS.map(({ key, unit, ...spec }) => ({
        ...spec,
        ...(unit === undefined ? {} : { unit }),
        external_id: deviceIds.feature(key),
      })),
    };
  },

  /**
   * States of every feature, from a refreshed snapshot (publishStates format).
   * The last-tour features are left out while the account has no tour yet.
   */
  buildStates(gladys, account, snapshot) {
    const deviceIds = ids(gladys, account);
    const state = (key, value) => ({
      device_feature_external_id: deviceIds.feature(key),
      state: value,
    });
    const week = periodTotals(snapshot.recorded, PERIODS.WEEK, snapshot.refreshedAt);
    const month = periodTotals(snapshot.recorded, PERIODS.MONTH, snapshot.refreshedAt);
    const year = periodTotals(snapshot.recorded, PERIODS.YEAR, snapshot.refreshedAt);
    const states = [
      state(FEATURES.WEEK_DISTANCE, metersToKm(week.distance)),
      state(FEATURES.MONTH_DISTANCE, metersToKm(month.distance)),
      state(FEATURES.YEAR_DISTANCE, metersToKm(year.distance)),
      state(FEATURES.YEAR_TOURS, year.tours),
      state(FEATURES.YEAR_ELEVATION_UP, Math.round(year.elevationUp)),
      state(FEATURES.YEAR_DURATION, Math.round((year.duration / 3600) * 10) / 10),
    ];
    const last = snapshot.lastRecorded;
    if (last) {
      states.push(
        {
          device_feature_external_id: deviceIds.feature(FEATURES.LAST_TOUR_NAME),
          text: last.name.slice(0, 255),
        },
        state(FEATURES.LAST_TOUR_DISTANCE, metersToKm(last.distance)),
        state(FEATURES.LAST_TOUR_DURATION, secondsToMinutes(last.duration)),
        state(FEATURES.LAST_TOUR_ELEVATION_UP, Math.round(last.elevationUp)),
        state(FEATURES.LAST_TOUR_SPEED, averageSpeedKmh(last)),
      );
    }
    return states;
  },
};
