import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Resolves where the offline translator lives. The launcher and Docker keep it
// in the project (.venv, .runtime); the desktop app sets ENGLISH_DESK_RUNTIME_DIR
// to a writable per-user folder because its program files are read-only.
// "../" is the project root for scripts/*.mjs and the app root for the bundled
// server (server-bundle/serve.mjs), so both layouts resolve alike.
// Files a child process must read cannot stay inside Electron's app.asar;
// electron-builder's asarUnpack puts them next to it in app.asar.unpacked.
export const unpacked = (path) =>
  path.replace(/\.asar(?=[\\/])/, ".asar.unpacked");

export function translationPaths(
  env = process.env,
  platform = process.platform,
) {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const custom = env.ENGLISH_DESK_RUNTIME_DIR;
  const runtime = custom ? join(custom, "translation") : join(root, ".runtime");
  const venv = custom ? join(runtime, "venv") : join(root, ".venv");
  const windows = platform === "win32";
  return {
    root,
    runtime,
    venv,
    python:
      env.ENGLISH_DESK_PYTHON ||
      join(venv, windows ? "Scripts/python.exe" : "bin/python"),
    argos: join(runtime, "argos"),
    worker: unpacked(join(root, "scripts", "translate_worker.py")),
    requirements: unpacked(
      join(root, "scripts", "translation-requirements.txt"),
    ),
    readyFile: join(runtime, "translation-ready.json"),
    // A child process needs a real working directory, never one inside app.asar.
    cwd: custom ? runtime : root,
  };
}

export function translationSupported(
  platform = process.platform,
  arch = process.arch,
) {
  return ["win32", "linux"].includes(platform) && arch === "x64";
}

export function translationFilesPresent(paths = translationPaths()) {
  return existsSync(paths.python) && existsSync(join(paths.argos, "packages"));
}

export function workerEnvironment(paths, env = process.env) {
  return {
    ...env,
    PYTHONIOENCODING: "utf-8",
    ENGLISH_DESK_ARGOS_DIR: paths.argos,
  };
}
