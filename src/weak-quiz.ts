import type { Word } from "./model.ts";

export type QuizQuestion = {
  word: Word;
  options: string[];
  answer: string;
};
const firstMeaning = (word: Word) =>
  word.meaning.split(/[;,]/)[0]?.trim() ?? "";

// A short multiple-choice round (English → Turkish) over the words the
// learner forgets most. Distractors are other cards' meanings. The quiz is
// practice only; it never changes review dates.
export function buildWeakQuiz(
  weak: Word[],
  all: Word[],
  { size = 10, random = Math.random } = {},
): QuizQuestion[] {
  const pool = [
    ...new Set(all.map(firstMeaning).filter((meaning) => meaning.length)),
  ];
  const shuffle = <T>(rows: T[]) => {
    const copy = [...rows];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
  const questions: QuizQuestion[] = [];
  for (const word of weak.slice(0, size)) {
    const answer = firstMeaning(word);
    if (!answer) continue;
    const others = shuffle(
      pool.filter(
        (meaning) =>
          meaning.toLocaleLowerCase("tr") !== answer.toLocaleLowerCase("tr"),
      ),
    ).slice(0, 3);
    if (others.length < 3) continue;
    questions.push({ word, answer, options: shuffle([answer, ...others]) });
  }
  return questions;
}
