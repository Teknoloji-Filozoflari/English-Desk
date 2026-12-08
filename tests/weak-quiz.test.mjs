import test from "node:test";
import assert from "node:assert/strict";
import { buildWeakQuiz } from "../src/weak-quiz.ts";

const word = (id, meaning) => ({
  id,
  word: id,
  meaning,
  type: "noun",
  synonyms: "",
  antonyms: "",
  example: "",
  translation: "",
  storyId: "",
});
const all = [
  word("give up", "vazgeçmek; bırakmak"),
  word("quiet", "sessiz"),
  word("garden", "bahçe"),
  word("book", "kitap"),
  word("river", "nehir"),
  word("empty", ""),
];

test("each question has the right meaning and three different distractors", () => {
  const quiz = buildWeakQuiz([all[0], all[1]], all, { random: () => 0.3 });
  assert.equal(quiz.length, 2);
  assert.equal(quiz[0].answer, "vazgeçmek");
  for (const question of quiz) {
    assert.equal(question.options.length, 4);
    assert.equal(new Set(question.options).size, 4);
    assert.ok(question.options.includes(question.answer));
  }
});

test("words without a meaning or without enough distractors are left out", () => {
  assert.deepEqual(buildWeakQuiz([all[5]], all), []);
  assert.deepEqual(buildWeakQuiz([all[0]], all.slice(0, 3)), []);
  assert.equal(buildWeakQuiz(all, all, { size: 2 }).length, 2);
});
