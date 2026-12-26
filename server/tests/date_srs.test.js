const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  isValidDateString,
  addDays,
  diffDays,
  weekStartMonday,
  isWithinOneDayOfServer,
} = require('../src/utils/dateStrings');
const {
  STEPS,
  MAX_STEP,
  initialReviewState,
  applyReviewGrade,
  previewIntervals,
} = require('../src/utils/srs');

describe('Date String Utilities', () => {
  it('validates strict calendar YYYY-MM-DD strings', () => {
    assert.equal(isValidDateString('2026-02-28'), true);
    assert.equal(isValidDateString('2024-02-29'), true); // leap year
    assert.equal(isValidDateString('2026-02-29'), false); // non-leap year
    assert.equal(isValidDateString('2026-04-31'), false);
    assert.equal(isValidDateString('2026-13-01'), false);
    assert.equal(isValidDateString('2026-2-5'), false);
  });

  it('addDays handles month, year, leap day, and DST boundaries', () => {
    assert.equal(addDays('2026-01-31', 1), '2026-02-01');
    assert.equal(addDays('2026-12-31', 1), '2027-01-01');
    assert.equal(addDays('2024-02-28', 1), '2024-02-29');
    assert.equal(addDays('2024-02-29', 1), '2024-03-01');
    assert.equal(addDays('2025-02-28', 1), '2025-03-01');
    // US DST spring-forward weekend (2026-03-08)
    assert.equal(addDays('2026-03-07', 2), '2026-03-09');
    assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  });

  it('diffDays returns signed whole days', () => {
    assert.equal(diffDays('2026-03-10', '2026-03-07'), 3);
    assert.equal(diffDays('2026-03-07', '2026-03-10'), -3);
    assert.equal(diffDays('2026-03-07', '2026-03-07'), 0);
  });

  it('weekStartMonday returns Monday for any day of the week', () => {
    // 2026-01-05 is Monday
    assert.equal(weekStartMonday('2026-01-05'), '2026-01-05');
    assert.equal(weekStartMonday('2026-01-07'), '2026-01-05'); // Wednesday
    assert.equal(weekStartMonday('2026-01-11'), '2026-01-05'); // Sunday
    assert.equal(weekStartMonday('2026-01-04'), '2025-12-29'); // Previous Sunday -> Dec 29
  });

  it('isWithinOneDayOfServer accepts +/- 1 day and rejects +/- 2 days', () => {
    const fixedNow = new Date(Date.UTC(2026, 5, 15, 12, 0, 0)); // 2026-06-15
    assert.equal(isWithinOneDayOfServer('2026-06-14', fixedNow), true);
    assert.equal(isWithinOneDayOfServer('2026-06-15', fixedNow), true);
    assert.equal(isWithinOneDayOfServer('2026-06-16', fixedNow), true);
    assert.equal(isWithinOneDayOfServer('2026-06-17', fixedNow), false);
    assert.equal(isWithinOneDayOfServer('2026-06-13', fixedNow), false);
  });
});

describe('Spaced Repetition Scheduler (SRS)', () => {
  it('initialReviewState sets +1 day for solved/solved-with-help and same day for attempted', () => {
    assert.deepEqual(initialReviewState('solved', '2026-05-01'), {
      step: 0,
      nextReviewOn: '2026-05-02',
      lapses: 0,
    });
    assert.deepEqual(initialReviewState('solved-with-help', '2026-05-01'), {
      step: 0,
      nextReviewOn: '2026-05-02',
      lapses: 0,
    });
    assert.deepEqual(initialReviewState('attempted', '2026-05-01'), {
      step: 0,
      nextReviewOn: '2026-05-01',
      lapses: 0,
    });
  });

  it('transitions correctly for again, hard, good, and easy', () => {
    const base = { step: 2, lapses: 1 }; // STEPS[2] = 7

    const againRes = applyReviewGrade(base, 'again', '2026-05-10');
    assert.equal(againRes.nextReview.step, 0);
    assert.equal(againRes.nextReview.lapses, 2);
    assert.equal(againRes.nextReview.nextReviewOn, '2026-05-11');
    assert.equal(againRes.intervalDays, 1);

    const hardRes = applyReviewGrade(base, 'hard', '2026-05-10');
    assert.equal(hardRes.nextReview.step, 2);
    assert.equal(hardRes.nextReview.lapses, 1);
    assert.equal(hardRes.intervalDays, 4); // round(7 * 0.6) = 4
    assert.equal(hardRes.nextReview.nextReviewOn, '2026-05-14');

    const goodRes = applyReviewGrade(base, 'good', '2026-05-10');
    assert.equal(goodRes.nextReview.step, 3);
    assert.equal(goodRes.intervalDays, STEPS[3]); // 14
    assert.equal(goodRes.nextReview.nextReviewOn, '2026-05-24');

    const easyRes = applyReviewGrade(base, 'easy', '2026-05-10');
    assert.equal(easyRes.nextReview.step, 4);
    assert.equal(easyRes.intervalDays, STEPS[4]); // 30
    assert.equal(easyRes.nextReview.nextReviewOn, '2026-06-09');
  });

  it('caps at step 0 and MAX_STEP and floors hard interval at 1 day', () => {
    const atZero = applyReviewGrade({ step: 0, lapses: 0 }, 'hard', '2026-05-10');
    assert.equal(atZero.intervalDays, 1); // max(1, round(1 * 0.6)) = 1

    const atMaxGood = applyReviewGrade({ step: MAX_STEP, lapses: 0 }, 'good', '2026-05-10');
    assert.equal(atMaxGood.nextReview.step, MAX_STEP);
    assert.equal(atMaxGood.intervalDays, 120);

    const atNearMaxEasy = applyReviewGrade({ step: MAX_STEP - 1, lapses: 0 }, 'easy', '2026-05-10');
    assert.equal(atNearMaxEasy.nextReview.step, MAX_STEP);
    assert.equal(atNearMaxEasy.intervalDays, 120);
  });

  it('previewIntervals returns days for all four grades', () => {
    assert.deepEqual(previewIntervals({ review: { step: 0 } }), {
      again: 1,
      hard: 1,
      good: 3,
      easy: 7,
    });
    assert.deepEqual(previewIntervals({ review: { step: 3 } }), {
      again: 1,
      hard: 8, // round(14 * 0.6) = 8
      good: 30,
      easy: 60,
    });
  });
});
