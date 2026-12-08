import {
  mkdir,
  readFile,
  writeFile,
  rename,
  copyFile,
  rm,
  readdir,
  stat,
  unlink,
} from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { join } from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { validateNotebook } from "../src/model.ts";
// On Windows a scanner or an open reader can briefly block atomic replacement.
// Retry the same rename; never delete/truncate the destination to get past a lock.
export async function replaceNotebookFile(
  source,
  destination,
  { renameFile = rename, platform = process.platform, wait = delay } = {},
) {
  for (let attempt = 0; ; attempt++) {
    try {
      await renameFile(source, destination);
      return;
    } catch (error) {
      if (
        platform !== "win32" ||
        !["EPERM", "EACCES", "EBUSY"].includes(error.code) ||
        attempt >= 5
      )
        throw error;
      await wait(20 * 2 ** attempt);
    }
  }
}

// Automatic copies are named `<epoch ms>-<uuid>.json`. Other files in the
// backups folder (for example preserved corrupt notebooks) are never pruned.
const SNAPSHOT = /^(\d{13})-[0-9a-f-]{36}\.json$/;
export const SNAPSHOT_POLICY = { recent: 50, days: 30 };
const dayKey = (time) => {
  const date = new Date(time);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
};
// Keep the newest `recent` copies plus the newest copy of each of the last
// `days` calendar days. Returns the names to delete.
export function snapshotsToPrune(
  names,
  now = Date.now(),
  { recent, days } = SNAPSHOT_POLICY,
) {
  const items = names
    .map((name) => ({ name, match: SNAPSHOT.exec(name) }))
    .filter((item) => item.match)
    .map((item) => ({ name: item.name, time: Number(item.match[1]) }))
    .sort((a, b) => b.time - a.time || b.name.localeCompare(a.name));
  const keep = new Set(items.slice(0, recent).map((item) => item.name));
  const seenDays = new Set();
  const oldest = now - days * 86_400_000;
  for (const item of items) {
    if (item.time < oldest) continue;
    const key = dayKey(item.time);
    if (seenDays.has(key)) continue;
    seenDays.add(key);
    keep.add(item.name);
  }
  return items.filter((item) => !keep.has(item.name)).map((item) => item.name);
}

export function createStore(
  directory,
  { replaceFile = replaceNotebookFile, now = Date.now } = {},
) {
  const file = join(directory, "notebook.json");
  const backups = join(directory, "backups");
  let queue = Promise.resolve();
  const revision = (text) => createHash("sha256").update(text).digest("hex");
  function enqueue(task) {
    const operation = queue.then(task);
    queue = operation.catch(() => {});
    return operation;
  }
  async function read() {
    try {
      const raw = await readFile(file, "utf8");
      return {
        data: validateNotebook(JSON.parse(raw)),
        revision: revision(raw),
      };
    } catch (error) {
      if (error.code === "ENOENT") return { data: null, revision: null };
      throw error;
    }
  }
  async function prune() {
    try {
      const names = await readdir(backups);
      for (const name of snapshotsToPrune(names, now()))
        await unlink(join(backups, name)).catch(() => {});
    } catch {
      // Pruning is housekeeping; it must never fail a successful save.
    }
  }
  async function write(checked, keepCurrent) {
    await mkdir(directory, { recursive: true });
    if (keepCurrent) {
      await mkdir(backups, { recursive: true });
      await copyFile(file, join(backups, `${now()}-${randomUUID()}.json`));
    }
    const raw = JSON.stringify(checked, null, 2) + "\n";
    const temporary = join(directory, `.notebook-${randomUUID()}.tmp`);
    try {
      await writeFile(temporary, raw, { flag: "wx", flush: true });
      await replaceFile(temporary, file);
    } catch (error) {
      // Keep the original error and previous notebook even if cleanup fails.
      await rm(temporary, { force: true }).catch(() => {});
      throw error;
    }
    if (keepCurrent) await prune();
    return { data: checked, revision: revision(raw) };
  }
  function conflict() {
    const error = new Error(
      "Kayıtlar başka bir pencerede değişti. Sayfayı yenileyip tekrar dene.",
    );
    error.status = 409;
    return error;
  }
  function update(expectedRevision, updater) {
    return enqueue(async () => {
      const current = await read();
      if (current.revision !== expectedRevision) throw conflict();
      const checked = validateNotebook(await updater(current.data));
      return write(checked, !!current.data);
    });
  }
  function save(data, expectedRevision) {
    return update(expectedRevision, () => data);
  }
  async function listSnapshots() {
    let names = [];
    try {
      names = await readdir(backups);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    const list = [];
    for (const name of names) {
      const match = SNAPSHOT.exec(name);
      if (!match) continue;
      try {
        const info = await stat(join(backups, name));
        if (!info.isFile()) continue;
        list.push({
          id: name.slice(0, -5),
          createdAt: new Date(Number(match[1])).toISOString(),
          size: info.size,
        });
      } catch {
        // A copy pruned between readdir and stat is simply not listed.
      }
    }
    return list.sort(
      (a, b) =>
        b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id),
    );
  }
  // Replace the notebook with an automatic copy. The current notebook is kept
  // as a new automatic copy first, so the step can be undone. When the current
  // file cannot be read at all, it is preserved as `corrupt-…json` instead.
  function restoreSnapshot(id, expectedRevision) {
    return enqueue(async () => {
      const name = `${id}.json`;
      if (typeof id !== "string" || !SNAPSHOT.test(name))
        throw Object.assign(new Error("Otomatik kopya bulunamadı."), {
          status: 404,
        });
      let checked;
      try {
        checked = validateNotebook(
          JSON.parse(await readFile(join(backups, name), "utf8")),
        );
      } catch (error) {
        if (error.code === "ENOENT")
          throw Object.assign(new Error("Otomatik kopya bulunamadı."), {
            status: 404,
          });
        throw new Error("Bu otomatik kopya okunamıyor; başka bir kopya seç.");
      }
      let current;
      try {
        current = await read();
      } catch {
        current = undefined;
      }
      if (current === undefined) {
        await mkdir(backups, { recursive: true });
        await copyFile(
          file,
          join(backups, `corrupt-${now()}-${randomUUID()}.json`),
        );
        return write(checked, false);
      }
      if (current.revision !== expectedRevision) throw conflict();
      return write(checked, !!current.data);
    });
  }
  return { read, save, update, listSnapshots, restoreSnapshot };
}
