import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { join } from "node:path";
import {
  translationPaths,
  translationSupported,
  workerEnvironment,
} from "./translation-paths.mjs";

const UV_VERSION = "0.12.18";
const UV_WINDOWS_SHA256 =
  "cae6a3bc25239f83dffb467a4b180508d9da23986c04639ebfa44e43e6a84bff";
const MODEL_URL = "https://argos-net.com/v1/translate-en_tr-1_5.argosmodel";
const MODEL_SHA256 =
  "2d553a00880a0c21dea5b1c375535659e6bf18c9bf2ce9847c2a2fd2ff50316a";

export const installSteps = [
  "Kurulum aracı indiriliyor",
  "Python hazırlanıyor",
  "Çeviri kütüphaneleri indiriliyor",
  "İngilizce-Türkçe model indiriliyor",
  "Model kuruluyor",
  "Çeviri deneniyor",
];

const sha256 = (content) => createHash("sha256").update(content).digest("hex");

export async function requirementsDigest(paths = translationPaths()) {
  return sha256(await readFile(paths.requirements));
}

// True when a finished install matches this machine and requirements file.
export async function translationInstalled(paths = translationPaths()) {
  if (!existsSync(paths.python) || !existsSync(join(paths.argos, "packages")))
    return false;
  try {
    const ready = JSON.parse(await readFile(paths.readyFile, "utf8"));
    return (
      ready.platform === process.platform &&
      ready.arch === process.arch &&
      ready.requirements === (await requirementsDigest(paths))
    );
  } catch {
    return false;
  }
}

// Installs uv, a private Python 3.11, the pinned libraries and the en->tr model.
// Every step is skipped when its result is already in place, so a retry after a
// dropped connection resumes instead of starting over.
export async function installTranslation({
  paths = translationPaths(),
  onStep = () => {},
  log = "inherit",
  fetchImpl = fetch,
} = {}) {
  if (!translationSupported())
    throw new Error("Otomatik kurulum Windows x64 ve Linux x64 içindir.");
  const { runtime } = paths;
  const windows = process.platform === "win32";
  const env = {
    ...workerEnvironment(paths),
    UV_PYTHON_INSTALL_DIR: join(runtime, "python"),
    UV_CACHE_DIR: join(runtime, "uv-cache"),
  };
  const run = (command, args, step) =>
    new Promise((resolve, reject) => {
      const child = spawn(command, args, {
        cwd: paths.cwd,
        env,
        windowsHide: true,
        stdio: log === "inherit" ? "inherit" : ["ignore", "pipe", "pipe"],
      });
      if (log !== "inherit") {
        child.stdout.on("data", (chunk) => log(String(chunk)));
        child.stderr.on("data", (chunk) => log(String(chunk)));
      }
      child.on("error", (error) =>
        reject(new Error(`${step} başarısız: ${error.message}`)),
      );
      child.on("exit", (code) =>
        code === 0
          ? resolve()
          : reject(new Error(`${step} başarısız (çıkış kodu ${code}).`)),
      );
    });
  const download = async (url, destination, expected, step) => {
    if (existsSync(destination)) {
      if (sha256(await readFile(destination)) === expected) return;
    }
    let response;
    try {
      response = await fetchImpl(url, { signal: AbortSignal.timeout(600000) });
    } catch {
      throw new Error(`${step}: internete bağlanılamadı.`);
    }
    if (!response.ok)
      throw new Error(`${step}: indirme hatası ${response.status}.`);
    const content = Buffer.from(await response.arrayBuffer());
    if (sha256(content) !== expected)
      throw new Error(
        `${step}: indirilen dosya bütünlük kontrolünden geçmedi.`,
      );
    await writeFile(destination, content);
  };

  await mkdir(runtime, { recursive: true });
  onStep(0);
  const asset = windows
    ? "uv-x86_64-pc-windows-msvc.zip"
    : "uv-x86_64-unknown-linux-gnu.tar.gz";
  const base = `https://github.com/astral-sh/uv/releases/download/${UV_VERSION}/`;
  const archive = join(runtime, asset);
  const uvDir = join(runtime, "uv");
  const uv = join(uvDir, windows ? "uv.exe" : "uv-x86_64-unknown-linux-gnu/uv");
  if (!existsSync(uv)) {
    let checksum = UV_WINDOWS_SHA256;
    if (!windows) {
      let response;
      try {
        response = await fetchImpl(base + asset + ".sha256", {
          signal: AbortSignal.timeout(30000),
        });
      } catch {
        throw new Error(`${installSteps[0]}: internete bağlanılamadı.`);
      }
      if (!response.ok)
        throw new Error(`${installSteps[0]}: sağlama değeri alınamadı.`);
      checksum = (await response.text()).trim().split(/\s+/)[0];
      if (!/^[a-f0-9]{64}$/.test(checksum))
        throw new Error(`${installSteps[0]}: geçersiz sağlama değeri.`);
    }
    await download(base + asset, archive, checksum, installSteps[0]);
    await mkdir(uvDir, { recursive: true });
    const quote = (value) => `'${value.replaceAll("'", "''")}'`;
    if (windows)
      await run(
        "powershell.exe",
        [
          "-NoProfile",
          "-NonInteractive",
          "-Command",
          `Expand-Archive -LiteralPath ${quote(archive)} -DestinationPath ${quote(uvDir)} -Force`,
        ],
        installSteps[0],
      );
    else await run("tar", ["-xzf", archive, "-C", uvDir], installSteps[0]);
  }

  onStep(1);
  if (!existsSync(paths.python))
    await run(
      uv,
      [
        "--system-certs",
        "venv",
        paths.venv,
        "--python",
        "3.11",
        "--managed-python",
      ],
      installSteps[1],
    );

  onStep(2);
  await run(
    uv,
    [
      "--system-certs",
      "pip",
      "install",
      "--python",
      paths.python,
      "-r",
      paths.requirements,
    ],
    installSteps[2],
  );

  onStep(3);
  const model = join(runtime, "translate-en_tr.argosmodel");
  await download(MODEL_URL, model, MODEL_SHA256, installSteps[3]);

  onStep(4);
  await run(paths.python, [paths.worker, "--install", model], installSteps[4]);

  onStep(5);
  await run(paths.python, [paths.worker, "--check"], installSteps[5]);
  await writeFile(
    paths.readyFile,
    JSON.stringify({
      platform: process.platform,
      arch: process.arch,
      requirements: await requirementsDigest(paths),
    }),
  );
}

// Runs one install at a time in the background and reports its progress, so the
// app can poll it and a second click never starts a parallel install.
export function createTranslationInstaller({
  install = installTranslation,
  ready = () => translationInstalled(),
  supported = translationSupported(),
  onFinished = () => {},
  log = () => {},
} = {}) {
  let running = null;
  let step = -1;
  let error = "";
  async function status() {
    return {
      supported,
      ready: !running && (await ready()),
      installing: !!running,
      step: running ? step : -1,
      steps: installSteps,
      error,
    };
  }
  function start() {
    if (!supported)
      throw new Error("Otomatik kurulum Windows x64 ve Linux x64 içindir.");
    if (running) return running;
    step = 0;
    error = "";
    running = (async () => {
      try {
        await install({ onStep: (index) => (step = index), log });
        onFinished();
      } catch (failure) {
        error =
          failure instanceof Error ? failure.message : "Kurulum tamamlanamadı.";
        log.failed?.(error);
      } finally {
        running = null;
        step = -1;
      }
    })();
    return running;
  }
  return { status, start };
}
