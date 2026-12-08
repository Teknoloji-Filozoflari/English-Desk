// FSRS-5 spaced repetition (Free Spaced Repetition Scheduler) with its published
// default parameters. Ratings map to the app's three answers: again=1, hard=2,
// good=3. Stability is in days: the gap after which recall falls to 90%.
export const FSRS_WEIGHTS = [
  0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575,
  0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655,
  0.6621,
] as const;
export const DESIRED_RETENTION = 0.9;
export const MAX_INTERVAL_DAYS = 3650;
const DECAY = -0.5;
const FACTOR = 19 / 81;
const w = FSRS_WEIGHTS;
export type Rating = 1 | 2 | 3;
export type MemoryState = { stability: number; difficulty: number };

const clampDifficulty = (value: number) => Math.min(10, Math.max(1, value));
const clampStability = (value: number) =>
  Math.min(MAX_INTERVAL_DAYS * 10, Math.max(0.01, value));

export function retrievability(elapsedDays: number, stability: number) {
  return Math.pow(1 + (FACTOR * Math.max(0, elapsedDays)) / stability, DECAY);
}

export function initialDifficulty(rating: Rating | 4) {
  return clampDifficulty(w[4] - Math.exp(w[5] * (rating - 1)) + 1);
}

export function initialState(rating: Rating): MemoryState {
  return {
    stability: w[rating - 1],
    difficulty: initialDifficulty(rating),
  };
}

function nextDifficulty(difficulty: number, rating: Rating) {
  const delta = -w[6] * (rating - 3);
  const damped = difficulty + (delta * (10 - difficulty)) / 9;
  // Mean reversion towards the difficulty of an "easy" first answer.
  return clampDifficulty(w[7] * initialDifficulty(4) + (1 - w[7]) * damped);
}

export function nextState(
  state: MemoryState,
  elapsedDays: number,
  rating: Rating,
): MemoryState {
  const { stability: s, difficulty: d } = state;
  const difficulty = nextDifficulty(d, rating);
  if (elapsedDays < 1) {
    // Same-day answer: only the short-term effect applies.
    return {
      stability: clampStability(s * Math.exp(w[17] * (rating - 3 + w[18]))),
      difficulty,
    };
  }
  const r = retrievability(elapsedDays, s);
  if (rating === 1)
    return {
      stability: clampStability(
        Math.min(
          s,
          w[11] *
            Math.pow(d, -w[12]) *
            (Math.pow(s + 1, w[13]) - 1) *
            Math.exp(w[14] * (1 - r)),
        ),
      ),
      difficulty,
    };
  const hardPenalty = rating === 2 ? w[15] : 1;
  return {
    stability: clampStability(
      s *
        (Math.exp(w[8]) *
          (11 - d) *
          Math.pow(s, -w[9]) *
          (Math.exp(w[10] * (1 - r)) - 1) *
          hardPenalty +
          1),
    ),
    difficulty,
  };
}

// Whole days until recall is expected to drop to the desired retention.
export function intervalDays(stability: number) {
  const days =
    (stability / FACTOR) * (Math.pow(DESIRED_RETENTION, 1 / DECAY) - 1);
  return Math.min(MAX_INTERVAL_DAYS, Math.max(1, Math.round(days)));
}
