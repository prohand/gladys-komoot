import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ACTIVITIES,
  ACTIVITY_LABELS,
  PERIODS,
  activityOf,
  averageSpeedKmh,
  formatDistance,
  formatDuration,
  periodStart,
  periodTotals,
  statisticsSince,
} from '../src/stats.js';
import { NOW, tour } from './helpers.js';

test('sports fall into their activity group, unknown ones into other', () => {
  assert.equal(activityOf('hike'), ACTIVITIES.HIKING);
  assert.equal(activityOf('jogging'), ACTIVITIES.RUNNING);
  assert.equal(activityOf('e_touringbicycle'), ACTIVITIES.CYCLING);
  assert.equal(activityOf('mtb_advanced'), ACTIVITIES.MOUNTAIN_BIKING);
  assert.equal(activityOf('racebike'), ACTIVITIES.ROAD_CYCLING);
  assert.equal(activityOf('skitour'), ACTIVITIES.WINTER);
  assert.equal(activityOf('paragliding'), ACTIVITIES.OTHER);
});

test('every activity has a label in the four languages, short enough for a badge', () => {
  for (const activity of Object.values(ACTIVITIES)) {
    for (const lang of ['en', 'fr', 'de', 'es']) {
      const label = ACTIVITY_LABELS[activity][lang];
      assert.ok(label && label.length <= 16, `${activity}.${lang}`);
    }
  }
});

test('the week starts on Monday, the month on the 1st, the year on 1 January', () => {
  // NOW is Wednesday 10 June 2026.
  assert.deepEqual(periodStart(PERIODS.WEEK, NOW), new Date(2026, 5, 8));
  assert.deepEqual(periodStart(PERIODS.MONTH, NOW), new Date(2026, 5, 1));
  assert.deepEqual(periodStart(PERIODS.YEAR, NOW), new Date(2026, 0, 1));
  const sunday = new Date(2026, 5, 14, 22);
  assert.deepEqual(periodStart(PERIODS.WEEK, sunday), new Date(2026, 5, 8));
});

test('the totals window starts with the week when it began last year', () => {
  const firstFriday = new Date(2027, 0, 1, 9); // Friday 1 January 2027
  assert.deepEqual(statisticsSince(firstFriday), new Date(2026, 11, 28));
  assert.deepEqual(statisticsSince(NOW), new Date(2026, 0, 1));
});

test('periodTotals adds up the tours of the period only', () => {
  const tours = [
    tour({
      date: new Date(2026, 5, 9).toISOString(),
      distance: 10000,
      duration: 3600,
      elevation_up: 100,
    }),
    tour({
      date: new Date(2026, 5, 2).toISOString(),
      distance: 20000,
      duration: 7200,
      elevation_up: 200,
    }),
    tour({
      date: new Date(2026, 1, 2).toISOString(),
      distance: 5000,
      duration: 1800,
      elevation_up: 50,
    }),
  ];
  assert.deepEqual(periodTotals(tours, PERIODS.WEEK, NOW), {
    tours: 1,
    distance: 10000,
    duration: 3600,
    elevationUp: 100,
  });
  assert.equal(periodTotals(tours, PERIODS.MONTH, NOW).tours, 2);
  assert.equal(periodTotals(tours, PERIODS.YEAR, NOW).distance, 35000);
});

test('the average speed uses the time in motion', () => {
  assert.equal(
    averageSpeedKmh(tour({ distance: 30000, duration: 9000, time_in_motion: 7200 })),
    15,
  );
  assert.equal(averageSpeedKmh(tour({ distance: 30000, duration: 7200, time_in_motion: 0 })), 15);
  assert.equal(averageSpeedKmh(tour({ distance: 0, duration: 0, time_in_motion: 0 })), 0);
});

test('durations and distances read the same way in every language', () => {
  assert.equal(formatDuration(42 * 60), '42 min');
  assert.equal(formatDuration(65 * 60), '1 h 05');
  assert.deepEqual(formatDistance(12345), { value: 12.3, unit: 'km' });
  assert.deepEqual(formatDistance(16093.44, 'us'), { value: 10, unit: 'mi' });
});
