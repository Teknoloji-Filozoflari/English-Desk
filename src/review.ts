import type { Word } from "./model.ts";
import { intervalDays, nextState, initialState } from "./fsrs.ts";

const DAY = 86_400_000;
const RELEARN_DELAY = 10 * 60_000;
const ratings = { again: 1, hard: 2, good: 3 } as const;
// Cards from the old doubling rule have no FSRS state. They start over: due
// now, and their next answer is scheduled like a first answer.
const hasMemory = (review: NonNullable<Word["review"]>) =>
  review.stability !== undefined && review.difficulty !== undefined;
export function isDue(word: Word, now = Date.now()) {
  return (
    !!word.meaning.trim() &&
    (!word.review || !hasMemory(word.review) || word.review.due <= now)
  );
}
export function reviewWord(
  word: Word,
  result: "again" | "hard" | "good",
  now = Date.now(),
): Word {
  const previous = word.review;
  const rating = ratings[result];
  const state =
    previous && hasMemory(previous)
      ? nextState(
          {
            stability: previous.stability!,
            difficulty: previous.difficulty!,
          },
          Math.max(
            0,
            (now -
              (previous.lastReview ?? previous.due - previous.interval * DAY)) /
              DAY,
          ),
          rating,
        )
      : initialState(rating);
  const interval = result === "again" ? 0 : intervalDays(state.stability);
  return {
    ...word,
    review: {
      due: now + (result === "again" ? RELEARN_DELAY : interval * DAY),
      interval,
      repetitions: result === "again" ? 0 : (previous?.repetitions ?? 0) + 1,
      stability: Math.round(state.stability * 1000) / 1000,
      difficulty: Math.round(state.difficulty * 1000) / 1000,
      lastReview: now,
    },
  };
}
