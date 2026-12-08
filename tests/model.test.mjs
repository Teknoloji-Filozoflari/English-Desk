import test from "node:test";
import assert from "node:assert/strict";
import {
  validateNotebook,
  tokenize,
  sentenceAt,
  removeStory,
} from "../src/model.ts";
const fixture = () => ({
  version: 1,
  stories: [
    {
      id: "s1",
      title: "Test",
      text: "Emma did not give up. She went home.",
      level: "A2",
      read: false,
    },
  ],
  words: [
    {
      id: "w1",
      word: "give up",
      meaning: "vazgeçmek",
      type: "",
      synonyms: "",
      antonyms: "",
      example: "Emma did not give up.",
      translation: "",
      storyId: "s1",
    },
  ],
  grammar: [],
});
test("Yedek kayıpsız geri yüklenir ve bilinmeyen alanları taşımaz", () => {
  const source = fixture();
  const result = validateNotebook(
    JSON.parse(JSON.stringify({ ...source, extra: "untrusted" })),
  );
  assert.deepEqual(result.words, source.words);
  assert.equal(result.stories[0].text, source.stories[0].text);
  assert.equal("extra" in result, false);
});
test("Geçersiz yedekler mevcut deftere uygulanmadan reddedilir", () => {
  for (const mutate of [
    (d) => {
      d.version = 7;
    },
    (d) => {
      d.stories.push(d.stories[0]);
    },
    (d) => {
      d.words[0].storyId = "missing";
    },
    (d) => {
      d.stories[0].read = "yes";
    },
    (d) => {
      d.words[0].word = 42;
    },
  ]) {
    const data = fixture();
    mutate(data);
    assert.throws(() => validateNotebook(data));
  }
});
test("Tense notları yedekte konularıyla birlikte korunur", () => {
  const data = fixture();
  data.grammar = [
    {
      id: "g1",
      title: "Kullanım",
      body: "Kendi notum",
      tense: "Present Simple",
    },
    {
      id: "g2",
      title: "Örnekler",
      body: "Her satıra yeni bir örnek",
      tense: "Present Simple",
    },
  ];
  assert.deepEqual(validateNotebook(data).grammar, data.grammar);
  data.grammar[1].tense = "Unknown Tense";
  assert.throws(() => validateNotebook(data));
});
test("Modality notları yedekte başlıklarıyla birlikte korunur", () => {
  const data = fixture();
  data.grammar = [
    {
      id: "m1",
      title: "Kullanım",
      body: "Kendi notum",
      modality: "3.1 Ability (yetenek)",
    },
  ];
  assert.deepEqual(validateNotebook(data).grammar, data.grammar);
  data.grammar[0].modality = "Unknown Modality";
  assert.throws(() => validateNotebook(data));
});
test("Kelime parçalama özgün noktalama, apostrof ve satır aralarını korur", () => {
  const text = "Emma's well-known book.\nDon't give up!";
  const tokens = tokenize(text);
  assert.equal(tokens.map((t) => t.text).join(""), text);
  for (const t of tokens) assert.equal(text.slice(t.start, t.end), t.text);
  assert.ok(tokens.some((t) => t.text === "Don't" && t.isWord));
});
test("İfade ve çekimli kelime örneği doğru cümleden alınır", () => {
  const text = fixture().stories[0].text;
  assert.equal(
    sentenceAt(text, text.indexOf("give"), text.indexOf("up") + 2),
    "Emma did not give up.",
  );
  assert.equal(
    sentenceAt(text, text.indexOf("went"), text.indexOf("went") + 4),
    "She went home.",
  );
});
test("Hikâyeyi silmek kelimeleri kaybetmez ve ilk nesneyi değiştirmez", () => {
  const source = fixture();
  const result = removeStory(source, "s1");
  assert.equal(result.stories.length, 0);
  assert.equal(result.words.length, 1);
  assert.equal(result.words[0].storyId, "");
  assert.equal(source.words[0].storyId, "s1");
  validateNotebook(result);
});
test("Hikâye notları yedekte saklanır, eski yedekler boş not listesiyle açılır", () => {
  const old = fixture();
  assert.deepEqual(validateNotebook(old).storyNotes, []);
  const note = {
    id: "n1",
    storyId: "s1",
    selection: "did not give up",
    category: "grammar",
    title: "Past simple olumsuz",
    body: "did not + fiilin yalın hâli",
  };
  const source = { ...old, storyNotes: [note] };
  const result = validateNotebook(source);
  assert.deepEqual(result.storyNotes, [note]);
  assert.deepEqual(result.words, old.words);
  assert.deepEqual(removeStory(result, "s1").storyNotes, []);
  assert.deepEqual(result.storyNotes, [note]);
});
test("Hikâye notunda geçersiz kategori ve hikâye bağlantısı reddedilir", () => {
  const note = {
    id: "n1",
    storyId: "s1",
    selection: "give up",
    category: "pattern",
    title: "Kalıp",
    body: "Vazgeçmek",
  };
  for (const patch of [
    { category: "unknown" },
    { storyId: "missing" },
    { selection: "" },
  ])
    assert.throws(() =>
      validateNotebook({ ...fixture(), storyNotes: [{ ...note, ...patch }] }),
    );
});
test("Ek kelime anlamları ve not etiketleri yedekte korunur", () => {
  const data = fixture();
  data.words[0].senses = [
    {
      meaning: "bırakmak",
      definition: "stop doing something",
      example: "Do not give up.",
      translation: "Vazgeçme.",
    },
  ];
  data.storyNotes = [
    {
      id: "n1",
      storyId: "s1",
      selection: "did not",
      category: "grammar",
      title: "Olumsuz",
      body: "Geçmiş zaman",
      tags: ["past simple", "olumsuz"],
    },
  ];
  const result = validateNotebook(data);
  assert.deepEqual(result.words[0].senses, data.words[0].senses);
  assert.deepEqual(result.storyNotes[0].tags, data.storyNotes[0].tags);
  assert.throws(() =>
    validateNotebook({
      ...data,
      words: [
        {
          ...data.words[0],
          senses: [{ ...data.words[0].senses[0], meaning: "" }],
        },
      ],
    }),
  );
});
test("Ses cümle zamanları saklanır, hikâye silindiğinde kaldırılır", () => {
  const data = fixture();
  data.stories[0].audioId = "test-audio";
  data.audioTimings = { s1: [0, 2.5, null, 7] };
  const result = validateNotebook(data);
  assert.deepEqual(result.audioTimings.s1, data.audioTimings.s1);
  assert.deepEqual(removeStory(result, "s1").audioTimings, {});
  for (const times of [[0, -1], [3, 2], [3, null, 2], [NaN], ["x"]])
    assert.throws(() =>
      validateNotebook({ ...data, audioTimings: { s1: times } }),
    );
});
