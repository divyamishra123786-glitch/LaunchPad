const { addDays } = require('./dateStrings');

const STEPS = [1, 3, 7, 14, 30, 60, 120];
const MAX_STEP = STEPS.length - 1;

function clampStep(step) {
  const n = Number(step);
  if (!Number.isFinite(n) || n < 0) return 0;
  if (n > MAX_STEP) return MAX_STEP;
  return Math.floor(n);
}

/**
 * Compute initial spaced-repetition state when a problem is first logged.
 * - solved / solved-with-help: step 0, due in 1 day
 * - attempted: step 0, due on solvedOn itself
 */
function initialReviewState(outcome, solvedOn) {
  const nextReviewOn = outcome === 'attempted' ? solvedOn : addDays(solvedOn, STEPS[0]);
  return {
    step: 0,
    nextReviewOn,
    lapses: 0,
  };
}

/**
 * Return the next step and interval (in days) for a given current step and grade.
 */
function computeGradeTransition(currentStep, grade) {
  const stepBefore = clampStep(currentStep);

  switch (grade) {
    case 'again': {
      const stepAfter = 0;
      return {
        stepBefore,
        stepAfter,
        intervalDays: STEPS[0],
        lapseIncrement: 1,
      };
    }
    case 'hard': {
      const stepAfter = stepBefore;
      return {
        stepBefore,
        stepAfter,
        intervalDays: Math.max(1, Math.round(STEPS[stepBefore] * 0.6)),
        lapseIncrement: 0,
      };
    }
    case 'good': {
      const stepAfter = Math.min(MAX_STEP, stepBefore + 1);
      return {
        stepBefore,
        stepAfter,
        intervalDays: STEPS[stepAfter],
        lapseIncrement: 0,
      };
    }
    case 'easy': {
      const stepAfter = Math.min(MAX_STEP, stepBefore + 2);
      return {
        stepBefore,
        stepAfter,
        intervalDays: STEPS[stepAfter],
        lapseIncrement: 0,
      };
    }
    default:
      throw new Error(`Unsupported review grade: ${grade}`);
  }
}

/**
 * Apply a review grade to a problem's review state on `onDate` (YYYY-MM-DD).
 */
function applyReviewGrade(currentReview, grade, onDate) {
  const currentStep = currentReview ? currentReview.step : 0;
  const currentLapses = currentReview ? currentReview.lapses || 0 : 0;
  const { stepBefore, stepAfter, intervalDays, lapseIncrement } = computeGradeTransition(
    currentStep,
    grade
  );

  return {
    nextReview: {
      step: stepAfter,
      nextReviewOn: addDays(onDate, intervalDays),
      lapses: currentLapses + lapseIncrement,
      lastReviewedOn: onDate,
    },
    historyEntry: {
      on: onDate,
      grade,
      stepBefore,
      stepAfter,
    },
    intervalDays,
  };
}

/**
 * Return the number of days each grade would give for a problem.
 */
function previewIntervals(problem) {
  const step = problem?.review?.step ?? 0;
  return {
    again: computeGradeTransition(step, 'again').intervalDays,
    hard: computeGradeTransition(step, 'hard').intervalDays,
    good: computeGradeTransition(step, 'good').intervalDays,
    easy: computeGradeTransition(step, 'easy').intervalDays,
  };
}

module.exports = {
  STEPS,
  MAX_STEP,
  initialReviewState,
  computeGradeTransition,
  applyReviewGrade,
  previewIntervals,
};
