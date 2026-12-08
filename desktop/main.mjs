// English Desk desktop app (Electron). It runs the same local server as the
// web version inside the app and shows it in a window, so the user needs no
// Node.js, npm or browser. Personal data lives in the user's app-data folder:
//   Windows: %APPDATA%\English Desk\data
//   Linux:   ~/.config/English Desk/data
import { app, BrowserWindow, dialog, Menu, shell } from "electron";
import { createServer } from "node:net";
import { join } from "node:path";

const PREFERRED_PORT = 18181;

if (!app.requestSingleInstanceLock()) app.quit();

let server;
let window;

// Use a fixed port when free, so browser storage (theme choice) stays the same
// between launches; otherwise let the system pick one.
function freePort(preferred) {
  return new Promise((resolve) => {
    const probe = createServer();
    probe.once("error", () => {
      const fallback = createServer();
      fallback.listen(0, "127.0.0.1", () => {
        const { port } = fallback.address();
        fallback.close(() => resolve(port));
      });
    });
    probe.listen(preferred, "127.0.0.1", () =>
      probe.close(() => resolve(preferred)),
    );
  });
}

async function startServer() {
  const data = join(app.getPath("userData"), "data");
  process.env.ENGLISH_DESK_DATA_DIR = data;
  process.env.ENGLISH_DESK_RUNTIME_DIR = join(
    app.getPath("userData"),
    "runtime",
  );
  const port = await freePort(PREFERRED_PORT);
  const origin = `http://127.0.0.1:${port}`;
  const { createNotebookServer } = await import("../server-bundle/serve.mjs");
  server = createNotebookServer({ directory: data, port, origins: [origin] });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });
  return origin;
}

function createWindow(origin) {
  window = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 420,
    minHeight: 500,
    title: "English Desk",
    autoHideMenuBar: true,
    backgroundColor: "#F5F2EC",
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });
  // Links to other sites open in the user's browser, never inside the app.
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url) && !url.startsWith(origin))
      void shell.openExternal(url);
    return { action: "deny" };
  });
  window.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith(origin)) {
      event.preventDefault();
      if (/^https?:\/\//.test(url)) void shell.openExternal(url);
    }
  });
  window.once("ready-to-show", () => window.show());
  void window.loadURL(origin + "/");
}

app.on("second-instance", () => {
  if (!window) return;
  if (window.isMinimized()) window.restore();
  window.focus();
});

app.whenReady().then(async () => {
  Menu.setApplicationMenu(null);
  try {
    createWindow(await startServer());
  } catch (error) {
    dialog.showErrorBox(
      "English Desk açılamadı",
      `Yerel kayıt sunucusu başlatılamadı: ${error?.message ?? error}`,
    );
    app.quit();
  }
});

app.on("window-all-closed", () => app.quit());
app.on("before-quit", () => {
  server?.close();
  server?.closeAllConnections?.();
});
