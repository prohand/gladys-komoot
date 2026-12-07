// -----------------------------------------------------------------------------
// Scene triggers (manifest `scene_triggers`, SDK v0.14+, Gladys 5.1+).
//
// A trigger is an EVENT: "a new tour was recorded", with its details. The
// values that last (distance of the week…) are device states instead, they
// already drive the standard "device state" trigger.
//
// The `data` of an event is flat (≤ 30 primitives). The core keeps the keys
// declared in the trigger `fields` (the filters: `activity`) and `variables`
// (exposed to the scene as {{triggerEvent.data.<key>}}) and drops the others.
// -----------------------------------------------------------------------------

import { tourUrl } from './komootClient.js';
import { activityOf, averageSpeedKmh, metersToKm, secondsToMinutes } from './stats.js';

// Keys are forever: scenes store them.
export const SCENE_TRIGGERS = {
  TOUR_RECORDED: 'tour_recorded',
  TOUR_PLANNED: 'tour_planned',
};

/** Event data describing one tour (variables declared in the manifest). */
export function tourEventData(tour) {
  return {
    activity: activityOf(tour.sport),
    sport: tour.sport,
    name: tour.name.slice(0, 1000),
    distance_km: metersToKm(tour.distance),
    duration_minutes: secondsToMinutes(tour.duration),
    elevation_up: Math.round(tour.elevationUp),
    average_speed: averageSpeedKmh(tour),
    date: tour.date ?? null,
    tour_url: tourUrl(tour.id),
  };
}
