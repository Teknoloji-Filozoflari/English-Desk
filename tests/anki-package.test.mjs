import test from "node:test";
import assert from "node:assert/strict";
import yazl from "yazl";
import {
  apkgToText,
  fieldText,
  wordsToApkg,
} from "../scripts/anki-package.mjs";
import { parseWordTable } from "../src/word-transfer.ts";

const zip = (files) =>
  new Promise((resolve) => {
    const archive = new yazl.ZipFile();
    for (const [name, content] of Object.entries(files))
      archive.addBuffer(Buffer.from(content), name);
    const chunks = [];
    archive.outputStream.on("data", (c) => chunks.push(c));
    archive.outputStream.on("end", () => resolve(Buffer.concat(chunks)));
    archive.end();
  });

test("Anki HTML fields become plain text", () => {
  assert.equal(
    fieldText(
      "<b>terk</b> etmek<br>[sound:a.mp3] &amp; <img src='x.png'>bırakmak&#39;",
    ),
    "terk etmek\n& bırakmak'",
  );
  assert.equal(fieldText("<script>alert(1)</script>ok&nbsp;"), "ok");
});

test("an exported package reads back with names, tags and escaped text", async () => {
  const file = await wordsToApkg([
    {
      id: "w1",
      word: "quiet",
      meaning: "sessiz",
      type: "adjective",
      example: 'The "room" <was> quiet\tnow.',
      translation: "Oda sessizdi.",
      level: "A2",
      tags: ["home life", "b1"],
    },
    {
      id: "blank",
      word: "  ",
      meaning: "",
      type: "",
      example: "",
      translation: "",
    },
  ]);
  const { text, notes, noteTypes } = await apkgToText(file);
  assert.equal(notes, 1);
  assert.equal(noteTypes, 1);
  const table = parseWordTable(text);
  assert.deepEqual(table.columns, [
    "Word",
    "Meaning",
    "Type",
    "Example",
    "Example translation",
    "Level",
    "Tags",
  ]);
  assert.deepEqual(table.rows[0], [
    "quiet",
    "sessiz",
    "adjective",
    'The "room" <was> quiet now.',
    "Oda sessizdi.",
    "A2",
    "home_life b1",
  ]);
});

test("broken and empty packages fail with a readable message", async () => {
  await assert.rejects(
    apkgToText(Buffer.from("nope")),
    /Anki paketi açılamadı/,
  );
  await assert.rejects(
    apkgToText(await zip({ media: "{}" })),
    /Anki koleksiyonu yok/,
  );
  await assert.rejects(apkgToText(Buffer.alloc(0)), /boş olmamalı/);
  await assert.rejects(wordsToApkg([]), /Dışa aktarılacak kelime yok/);
});

// Both fixtures were exported by Anki 26.09 from a "Basic" deck: one in the
// current format (zstd collection.anki21b) and one with legacy support.
for (const name of ["anki-26-current.apkg", "anki-26-legacy.apkg"])
  test(`packages from Anki itself are read: ${name}`, async () => {
    const { readFile } = await import("node:fs/promises");
    const { text, notes } = await apkgToText(
      await readFile(new URL(`./fixtures/${name}`, import.meta.url)),
    );
    assert.equal(notes, 3);
    const table = parseWordTable(text);
    assert.deepEqual(table.columns, ["Front", "Back", "Tags"]);
    assert.deepEqual(table.rows[0], [
      "abandon",
      "terk etmek\n& bırakmak",
      "B2 verbs",
    ]);
    assert.deepEqual(table.rows[2], ["tab here", 'say "hi"', ""]);
  });
