import test from "node:test";
import assert from "node:assert/strict";
import {
  analyzeText,
  lemmaCandidates,
  wordLevel,
} from "../scripts/text-level.mjs";

const a1 =
  "My name is Tom. I am ten years old. I live in a small house with my mother, my father and my sister. We have a dog. His name is Max. Every morning I eat bread and drink milk. Then I go to school by bus. I like my teacher. She is very nice. After school I play football with my friends in the park.";
const b2 =
  "Despite the widespread assumption that remote work reduces productivity, recent research suggests the opposite. Employees who are given flexibility over their schedules often report higher levels of satisfaction and commitment. Nevertheless, managers remain concerned about maintaining collaboration and a sense of community. Some organisations have therefore adopted a hybrid approach, requiring staff to attend the office on certain days while allowing them to work from home otherwise.";

test("inflected words resolve to their base form's level", () => {
  assert.ok(lemmaCandidates("stopped").includes("stop"));
  assert.ok(lemmaCandidates("running").includes("run"));
  assert.ok(lemmaCandidates("studies").includes("study"));
  assert.ok(lemmaCandidates("children").includes("child"));
  assert.equal(wordLevel("walked"), wordLevel("walk"));
  assert.equal(wordLevel("Houses"), wordLevel("house"));
  assert.equal(wordLevel("qzxv"), "");
});

test("simple and advanced texts get different estimates", () => {
  const easy = analyzeText(a1);
  const hard = analyzeText(b2);
  assert.equal(easy.estimate, "A1");
  assert.equal(hard.estimate, "B2");
  assert.ok(hard.coverage.A1 < easy.coverage.A1);
  assert.equal(hard.coverage.C2, 100);
  assert.equal(hard.words.flexibility, "B2");
  assert.equal(easy.words.tom, undefined, "names are not rated");
});

test("short texts do not claim a level", () => {
  const result = analyzeText("The cat sat on the mat.");
  assert.equal(result.estimate, "");
  assert.ok(result.rated > 0);
  assert.deepEqual(analyzeText("").words, {});
});

test("the level API analyzes local text only", async () => {
  const { createServer } = await import("node:net");
  const { mkdtemp, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { createNotebookServer } = await import("../scripts/serve.mjs");
  const directory = await mkdtemp(join(tmpdir(), "english-desk-level-"));
  const port = await new Promise((resolve) => {
    const probe = createServer().listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
  const origin = `http://127.0.0.1:${port}`;
  const server = createNotebookServer({ directory, port, origins: [origin] });
  await new Promise((resolve) => server.listen(port, "127.0.0.1", resolve));
  try {
    const post = (body, headers = {}) =>
      fetch(origin + "/api/text/level", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify(body),
      });
    const ok = await post({ text: a1 });
    assert.equal(ok.status, 200);
    assert.equal((await ok.json()).estimate, "A1");
    assert.equal((await post({ text: 5 })).status, 400);
    assert.equal(
      (await post({ text: a1 }, { Origin: "http://evil.example" })).status,
      403,
    );
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await rm(directory, { recursive: true, force: true });
  }
});
