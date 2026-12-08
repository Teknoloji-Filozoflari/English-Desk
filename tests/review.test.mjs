import test from "node:test";
import assert from "node:assert/strict";
import { isDue, reviewWord } from "../src/review.ts";
import { validateNotebook } from "../src/model.ts";

const word = {
  id: "w1",
  word: "book",
  meaning: "kitap",
  type: "noun",
  synonyms: "",
  antonyms: "",
  example: "",
  translation: "",
  storyId: "",
};

test("kelime tekrarı zamanı ve yedek turu korunur", () => {
  const now = 1_800_000_000_000;
  assert.equal(isDue(word, now), true);
  const learned = reviewWord(word, "good", now);
  assert.equal(isDue(learned, now), false);
  assert.equal(isDue(learned, now + 2 * 86_400_000), false);
  assert.equal(isDue(learned, now + 3 * 86_400_000), true);
  const second = reviewWord(learned, "good", now + 3 * 86_400_000);
  assert.ok(second.review.interval > learned.review.interval);
  const again = reviewWord(second, "again", now + 3 * 86_400_000);
  assert.equal(again.review.repetitions, 0);
  const backup = validateNotebook({
    version: 1,
    stories: [
      { id: "s1", title: "Story", text: "Text", level: "A1", read: false },
    ],
    words: [again],
    grammar: [],
    storyNotes: [],
  });
  assert.deepEqual(backup.words[0].review, again.review);
});

test("FSRS grows intervals on success, shrinks memory on a lapse", () => {
  const day = 86_400_000;
  let now = 1_800_000_000_000;
  let card = reviewWord(word, "good", now);
  const intervals = [card.review.interval];
  for (let i = 0; i < 5; i++) {
    now = card.review.due;
    card = reviewWord(card, "good", now);
    intervals.push(card.review.interval);
  }
  for (let i = 1; i < intervals.length; i++)
    assert.ok(intervals[i] > intervals[i - 1], intervals.join(","));
  assert.ok(
    intervals.at(-1) > 60 && intervals.at(-1) < 3650,
    intervals.join(","),
  );
  const lapse = reviewWord(card, "again", card.review.due);
  assert.equal(lapse.review.due, card.review.due + 10 * 60_000);
  assert.ok(lapse.review.stability < card.review.stability);
  assert.ok(lapse.review.difficulty > card.review.difficulty);
  const relearned = reviewWord(lapse, "good", lapse.review.due + day);
  assert.ok(relearned.review.interval < intervals.at(-1));
  const hard = reviewWord(card, "hard", card.review.due);
  const good = reviewWord(card, "good", card.review.due);
  assert.ok(hard.review.interval < good.review.interval);
});

test("cards from the old scheduler start over under FSRS", () => {
  const day = 86_400_000;
  const due = 1_800_000_000_000;
  const legacy = { ...word, review: { due, interval: 20, repetitions: 4 } };
  assert.equal(isDue(legacy, due - 30 * day), true, "due at once");
  const now = due - 30 * day;
  const next = reviewWord(legacy, "good", now);
  assert.equal(next.review.interval, 3, "scheduled like a first answer");
  assert.equal(next.review.repetitions, 5);
  assert.equal(next.review.lastReview, now);
  assert.equal(isDue(next, now + day), false);
  const backup = validateNotebook({
    version: 1,
    stories: [],
    words: [next],
    grammar: [],
    storyNotes: [],
  });
  assert.deepEqual(backup.words[0].review, next.review);
  assert.throws(() =>
    validateNotebook({
      version: 1,
      stories: [],
      words: [{ ...next, review: { ...next.review, difficulty: 42 } }],
      grammar: [],
      storyNotes: [],
    }),
  );
});
