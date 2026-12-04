import { expect, test } from 'vitest';
import { buildPlanningTimeline } from '../../src/features/planning/timeline';

test('places overlapping events in distinct lanes and reuses a free lane', () => {
  const timeline = buildPlanningTimeline([[
    { start: '08:30', end: '10:00' },
    { start: '09:00', end: '09:15' },
    { start: '10:00', end: '11:00' },
    { start: '20:30', end: '21:15' },
    {},
  ]]);
  expect(timeline.firstHour).toBe(8);
  expect(timeline.hourCount).toBe(14);
  expect(timeline.columns[0].laneCount).toBe(2);
  expect(timeline.columns[0].placements.map(({ lane, start, end }) => [lane, start, end]))
    .toEqual([[0, 510, 600], [1, 540, 555], [0, 600, 660], [0, 1230, 1275]]);
  expect(timeline.columns[0].untimed).toEqual([{}]);
});
