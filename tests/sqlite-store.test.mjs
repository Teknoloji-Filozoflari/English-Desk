import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  createStore,
  joinNotebook,
  splitNotebook,
} from "../scripts/notebook-store.mjs";

const word = (id, extra = {}) => ({
  id,
  word: id,
  meaning: "anlam",
  type: "noun",
  synonyms: "",
  antonyms: "",
  example: "",
  translation: "",
  storyId: "",
  ...extra,
});
const notebook = (words) => ({
  version: 1,
  stories: [],
  words,
  grammar: [],
  storyNotes: [],
  audioTimings: {},
  studyPreferences: { dailyNewWordGoal: 5 },
  exams: { tests: [], attempts: [], topics: [{ id: "t", title: "Konu" }] },
});
async function directory(t) {
  const path = await mkdtemp(join(tmpdir(), "english-desk-sqlite-"));
  t.after(() => rm(path, { recursive: true, force: true }));
  return path;
}

test("a notebook.json from an earlier version is read as is and moved into the database on the first save", async (t) => {
  const path = await directory(t);
  const legacy = notebook([word("a"), word("b")]);
  const raw = JSON.stringify(legacy);
  await writeFile(join(path, "notebook.json"), raw);
  const store = createStore(path);
  const loaded = await store.read();
  assert.deepEqual(loaded.data, legacy);
  assert.equal(await readFile(join(path, "notebook.json"), "utf8"), raw);
  assert.equal(existsSync(join(path, "notebook.sqlite")), false);

  const next = { ...legacy, words: [...legacy.words, word("c")] };
  const saved = await store.save(next, loaded.revision);
  assert.deepEqual(saved.data, next);
  assert.equal(existsSync(join(path, "notebook.json")), false);
  assert.equal(
    await readFile(join(path, "notebook.pre-sqlite.json"), "utf8"),
    raw,
  );
  // The migration always keeps a copy of the notebook as it was.
  assert.equal((await store.listSnapshots()).length, 1);
  store.close();
  const reopened = createStore(path);
  assert.deepEqual(await reopened.read(), saved);
  reopened.close();
});

test("a save writes only the records that changed and keeps their order", async (t) => {
  const path = await directory(t);
  const store = createStore(path);
  const words = Array.from({ length: 200 }, (_, i) => word(`w${i}`));
  let { revision } = await store.save(notebook(words), null);
  store.close();
  const probe = new DatabaseSync(join(path, "notebook.sqlite"));
  probe.exec(
    "CREATE TABLE touched (key TEXT); CREATE TRIGGER t AFTER UPDATE ON records BEGIN INSERT INTO touched VALUES (NEW.key); END; CREATE TRIGGER i AFTER INSERT ON records BEGIN INSERT INTO touched VALUES (NEW.key); END;",
  );
  probe.close();
  const again = createStore(path);
  const changed = notebook(
    words.map((w, i) => (i === 7 ? { ...w, meaning: "yeni" } : w)),
  );
  ({ revision } = await again.save(changed, revision));
  const check = new DatabaseSync(join(path, "notebook.sqlite"));
  const touched = check.prepare("SELECT key FROM touched").all();
  check.close();
  assert.deepEqual(
    touched.map((row) => row.key),
    ["w7"],
  );
  // Moving a record to the front keeps the order the app saved.
  const reordered = notebook([
    changed.words[199],
    ...changed.words.slice(0, 199),
  ]);
  await again.save(reordered, revision);
  assert.deepEqual(
    (await createStore(path).read()).data.words.map((w) => w.id).slice(0, 3),
    ["w199", "w0", "w1"],
  );
  again.close();
});

test("records without unique ids and nested collections survive a round trip", () => {
  const data = notebook([word("a")]);
  data.learning = {
    grammarHistory: [{ id: "x", at: 1 }, { id: "x", at: 2 }, { at: 3 }],
    mistakeHistory: [],
    weekly: [],
  };
  const { skeleton, rows } = splitNotebook(data);
  assert.deepEqual(
    rows.get("learning.grammarHistory").map((row) => row.key),
    ["x", "#1", "#2"],
  );
  const asMaps = new Map(
    [...rows].map(([name, list]) => [
      name,
      new Map(list.map((row) => [row.key, row])),
    ]),
  );
  assert.deepEqual(joinNotebook(skeleton, asMaps), data);
});

test("an interrupted migration still reads the original notebook.json", async (t) => {
  const path = await directory(t);
  const legacy = notebook([word("kept")]);
  await writeFile(join(path, "notebook.json"), JSON.stringify(legacy));
  // An empty database file, as if the first save stopped before committing.
  new DatabaseSync(join(path, "notebook.sqlite")).close();
  const store = createStore(path);
  const loaded = await store.read();
  assert.deepEqual(loaded.data, legacy);
  await store.save(loaded.data, loaded.revision);
  assert.equal(existsSync(join(path, "notebook.json")), false);
  assert.deepEqual((await store.read()).data, legacy);
  assert.ok((await readdir(path)).includes("notebook.pre-sqlite.json"));
  store.close();
});
