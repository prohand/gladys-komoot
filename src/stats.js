// -----------------------------------------------------------------------------
// Pure helpers on the Komoot tours: activity groups, period totals and the
// localized labels the widget and the scenes show. No I/O here.
// -----------------------------------------------------------------------------

// Activity groups: Komoot has about thirty sport keys (and adds some over
// time); scenes filter on these few groups. The keys are stored in the users'
// scenes (trigger and action options): never rename one.
export const ACTIVITIES = {
  HIKING: 'hiking',
  RUNNING: 'running',
  CYCLING: 'cycling',
  MOUNTAIN_BIKING: 'mountain_biking',
  ROAD_CYCLING: 'road_cycling',
  WINTER: 'winter',
  OTHER: 'other',
};

const SPORT_TO_ACTIVITY = {
  hike: ACTIVITIES.HIKING,
  mountaineering: ACTIVITIES.HIKING,
  mountaineering_advanced: ACTIVITIES.HIKING,
  nordicwalking: ACTIVITIES.HIKING,
  climbing: ACTIVITIES.HIKING,
  jogging: ACTIVITIES.RUNNING,
  touringbicycle: ACTIVITIES.CYCLING,
  e_touringbicycle: ACTIVITIES.CYCLING,
  citybike: ACTIVITIES.CYCLING,
  mtb_easy: ACTIVITIES.CYCLING,
  e_mtb_easy: ACTIVITIES.CYCLING,
  mtb: ACTIVITIES.MOUNTAIN_BIKING,
  e_mtb: ACTIVITIES.MOUNTAIN_BIKING,
  mtb_advanced: ACTIVITIES.MOUNTAIN_BIKING,
  e_mtb_advanced: ACTIVITIES.MOUNTAIN_BIKING,
  downhillbike: ACTIVITIES.MOUNTAIN_BIKING,
  racebike: ACTIVITIES.ROAD_CYCLING,
  e_racebike: ACTIVITIES.ROAD_CYCLING,
  nordic: ACTIVITIES.WINTER,
  skialpin: ACTIVITIES.WINTER,
  skitour: ACTIVITIES.WINTER,
  sled: ACTIVITIES.WINTER,
  snowboard: ACTIVITIES.WINTER,
  snowshoe: ACTIVITIES.WINTER,
};

export const ACTIVITY_LABELS = {
  [ACTIVITIES.HIKING]: { en: 'Hiking', fr: 'Randonnée', de: 'Wandern', es: 'Senderismo' },
  [ACTIVITIES.RUNNING]: { en: 'Running', fr: 'Course à pied', de: 'Laufen', es: 'Correr' },
  [ACTIVITIES.CYCLING]: { en: 'Cycling', fr: 'Vélo', de: 'Radfahren', es: 'Ciclismo' },
  [ACTIVITIES.MOUNTAIN_BIKING]: { en: 'Mountain bike', fr: 'VTT', de: 'Mountainbike', es: 'BTT' },
  [ACTIVITIES.ROAD_CYCLING]: {
    en: 'Road cycling',
    fr: 'Vélo de route',
    de: 'Rennrad',
    es: 'Ciclismo de ruta',
  },
  [ACTIVITIES.WINTER]: {
    en: 'Winter sports',
    fr: "Sports d'hiver",
    de: 'Wintersport',
    es: 'Deporte invernal',
  },
  [ACTIVITIES.OTHER]: { en: 'Other', fr: 'Autre', de: 'Sonstiges', es: 'Otro' },
};

/** Activity group of a Komoot sport key; unknown sports fall into `other`. */
export function activityOf(sport) {
  return SPORT_TO_ACTIVITY[sport] ?? ACTIVITIES.OTHER;
}

export const PERIODS = { WEEK: 'week', MONTH: 'month', YEAR: 'year' };

/**
 * Start of the current week (Monday), month or year, in the container's time
 * zone (TZ environment variable, UTC by default).
 */
export function periodStart(period, now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (period === PERIODS.WEEK) {
    const daysSinceMonday = (start.getDay() + 6) % 7;
    start.setDate(start.getDate() - daysSinceMonday);
  } else if (period === PERIODS.MONTH) {
    start.setDate(1);
  } else {
    start.setMonth(0, 1);
  }
  return start;
}

/** Earliest date the totals need: the week can start in the previous year. */
export function statisticsSince(now = new Date()) {
  const week = periodStart(PERIODS.WEEK, now);
  const year = periodStart(PERIODS.YEAR, now);
  return week < year ? week : year;
}

/**
 * Totals of the recorded tours since the start of a period.
 * @returns {{ tours: number, distance: number, duration: number, elevationUp: number }}
 *   distance and elevation in meters, duration in seconds.
 */
export function periodTotals(tours, period, now = new Date()) {
  const start = periodStart(period, now);
  const totals = { tours: 0, distance: 0, duration: 0, elevationUp: 0 };
  for (const tour of tours) {
    if (new Date(tour.date) >= start) {
      totals.tours += 1;
      totals.distance += tour.distance;
      totals.duration += tour.duration;
      totals.elevationUp += tour.elevationUp;
    }
  }
  return totals;
}

const round = (value, decimals) => {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
};

export const metersToKm = (meters) => round(meters / 1000, 2);
export const secondsToMinutes = (seconds) => Math.round(seconds / 60);

/** Average moving speed in km/h (0 for a tour without time). */
export function averageSpeedKmh(tour) {
  const seconds = tour.timeInMotion > 0 ? tour.timeInMotion : tour.duration;
  return seconds > 0 ? round((tour.distance / seconds) * 3.6, 1) : 0;
}

/** "1 h 05" / "42 min": the same in the four languages. */
export function formatDuration(seconds) {
  const minutes = secondsToMinutes(seconds);
  if (minutes < 60) {
    return `${minutes} min`;
  }
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`;
}

/** Distance for display, in the unit system of the user viewing it. */
export function formatDistance(meters, units = 'metric') {
  if (units === 'us') {
    return { value: round(meters / 1609.344, 1), unit: 'mi' };
  }
  return { value: round(meters / 1000, 1), unit: 'km' };
}

/** Elevation for display, in the unit system of the user viewing it. */
export function formatElevation(meters, units = 'metric') {
  if (units === 'us') {
    return { value: Math.round(meters * 3.28084), unit: 'ft' };
  }
  return { value: Math.round(meters), unit: 'm' };
}
