// Rule tests for the CE points rules (section 8.7). Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pointsFromLength, pointsForCourse, ceYearOf, checkExternal, mergeRanges, coverage, totals } from '../src/lib/ce';

test('points by length: edges', () => {
  const m = (x: number) => pointsFromLength(x * 60);
  assert.equal(m(29), 0); assert.equal(m(30), 0.5); assert.equal(m(45), 0.5); assert.equal(m(46), 1);
  assert.equal(m(59), 1); assert.equal(m(60), 1); assert.equal(m(62), 1); assert.equal(m(92), 1.5); assert.equal(m(106), 2);
});
test('per content type', () => {
  assert.deepEqual(pick(pointsForCourse({ type: 'lecture', itemSeconds: [62 * 60], hasQuiz: true })), [1, 0]);
  assert.deepEqual(pick(pointsForCourse({ type: 'lecture', itemSeconds: [40 * 60], hasQuiz: false })), [0, 0.5]);
  assert.deepEqual(pick(pointsForCourse({ type: 'lecture', itemSeconds: [0], hasQuiz: true })), [1, 0]); // no length: 1 hour
  assert.deepEqual(pick(pointsForCourse({ type: 'procedure', itemSeconds: [0], hasQuiz: true })), [0, 0]); // no length: 0
  assert.deepEqual(pick(pointsForCourse({ type: 'procedure', itemSeconds: [20 * 60], hasQuiz: true })), [0, 0]);
  assert.deepEqual(pick(pointsForCourse({ type: 'pathway', itemSeconds: [1, 2, 3], hasQuiz: true })), [3, 0]);
  assert.deepEqual(pick(pointsForCourse({ type: 'podcast', itemSeconds: [], hasQuiz: false })), [0, 0.5]);
  for (const t of ['journal', 'blog', 'wfy', 'purrspective']) assert.deepEqual(pick(pointsForCourse({ type: t, itemSeconds: [], hasQuiz: false })), [0, 0]);
});
test('CE year runs 1 July to 30 June', () => {
  assert.equal(ceYearOf('2026-06-30'), '2025-26');
  assert.equal(ceYearOf('2026-07-01'), '2026-27');
  assert.equal(ceYearOf('2027-01-15'), '2026-27');
});
test('external CE checks', () => {
  const today = '2026-12-18';
  assert.match(checkExternal({ title: 'x', venue: 'y', date: '0024-05-01', hours: 2 }, today)!, /date/);
  assert.match(checkExternal({ title: 'x', venue: 'y', date: '2027-01-01', hours: 2 }, today)!, /date/);
  assert.match(checkExternal({ title: 'x', venue: 'y', date: '2026-05-01', hours: 50 }, today)!, /hours/);
  assert.equal(checkExternal({ title: 'x', venue: 'y', date: '2026-05-01', hours: 2 }, today), null);
});
test('watch ranges: skipping does not count', () => {
  assert.equal(Math.round(coverage([[0, 0.1], [0.9, 1]]) * 100), 20);
  assert.deepEqual(mergeRanges([[0, 0.5], [0.4, 1]]), [[0, 1]]);
  assert.equal(coverage([[0, 0.5], [0, 0.5]]), 0.5); // sending twice adds nothing
});
test('totals: Total Points counts structured only', () => {
  const t = totals([{ sourceType: 'course', structured: 1, unstructured: 0.5 }, { sourceType: 'webinar', structured: 1, unstructured: 0 }, { sourceType: 'external', structured: 6, unstructured: 0 }]);
  assert.deepEqual(t, { academyS: 1, academyU: 0.5, live: 1, events: 6, total: 8 });
});
function pick(p: { structured: number; unstructured: number }) { return [p.structured, p.unstructured]; }
