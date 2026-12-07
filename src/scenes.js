// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`, SDK v0.14+, Gladys 5.1+).
//
// Komoot is read-only for this integration: the actions refresh the data and
// read it, so a scene can say "you rode 84 km this week" or gate on the last
// tour. Each handler receives the RESOLVED fields (scene variables
// substituted, defaults applied) and returns the declared `outputs` (scalars).
// Throwing fails this action only: the scene logs it and goes on.
//
// Never fire a scene event as a consequence of an action: a scene bound to
// `tour_recorded` that runs `refresh_tours` would loop. A refresh run here
// publishes the states but leaves the new tours unseen: the next poll fires
// their triggers (see src/integration.js).
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { tourEventData } from './triggers.js';
import { PERIODS, activityOf, metersToKm, periodTotals, secondsToMinutes } from './stats.js';

const logger = createLogger({ name: 'scenes' });

// The `any` option of the activity selects (no filter).
export const ANY_ACTIVITY = 'any';

const matchesActivity = (tour, activity) =>
  !activity || activity === ANY_ACTIVITY || activityOf(tour.sport) === activity;

/** The snapshot of the tours, refreshed first when there is none yet. */
async function currentSnapshot(integration) {
  return integration.service.snapshot ?? (await integration.refresh()).snapshot;
}

export const SCENE_ACTIONS = {
  async refresh_tours(gladys, { integration }) {
    logger.info('Scene action refresh_tours');
    const { snapshot, newRecorded } = await integration.refresh();
    const week = periodTotals(snapshot.recorded, PERIODS.WEEK, snapshot.refreshedAt);
    const year = periodTotals(snapshot.recorded, PERIODS.YEAR, snapshot.refreshedAt);
    return {
      new_tours: newRecorded.length,
      last_tour_name: snapshot.lastRecorded?.name ?? '',
      last_tour_distance_km: snapshot.lastRecorded ? metersToKm(snapshot.lastRecorded.distance) : 0,
      week_distance_km: metersToKm(week.distance),
      year_distance_km: metersToKm(year.distance),
    };
  },

  async get_last_tour(gladys, { fields, integration }) {
    logger.info(`Scene action get_last_tour (${fields.activity ?? ANY_ACTIVITY})`);
    const snapshot = await currentSnapshot(integration);
    const candidates = snapshot.lastRecorded
      ? [...snapshot.recorded, snapshot.lastRecorded]
      : snapshot.recorded;
    const tour = candidates.find((candidate) => matchesActivity(candidate, fields.activity));
    if (!tour) {
      // Not an error: the scene author gates on `found`.
      return { found: false };
    }
    const {
      activity,
      sport,
      name,
      distance_km,
      duration_minutes,
      elevation_up,
      average_speed,
      date,
      tour_url,
    } = tourEventData(tour);
    return {
      found: true,
      activity,
      sport,
      name,
      distance_km,
      duration_minutes,
      elevation_up,
      average_speed,
      date,
      tour_url,
    };
  },

  async get_statistics(gladys, { fields, integration }) {
    const period = Object.values(PERIODS).includes(fields.period) ? fields.period : PERIODS.WEEK;
    logger.info(`Scene action get_statistics (${period}, ${fields.activity ?? ANY_ACTIVITY})`);
    const snapshot = await currentSnapshot(integration);
    const tours = snapshot.recorded.filter((tour) => matchesActivity(tour, fields.activity));
    const totals = periodTotals(tours, period, snapshot.refreshedAt);
    return {
      tours: totals.tours,
      distance_km: metersToKm(totals.distance),
      duration_minutes: secondsToMinutes(totals.duration),
      elevation_up: Math.round(totals.elevationUp),
    };
  },
};
