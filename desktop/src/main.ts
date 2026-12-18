import {
  app,
  BrowserWindow,
  clipboard,
  ipcMain,
  Menu,
  net,
  powerMonitor,
  protocol,
  session,
} from "electron";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  APP_ORIGIN,
  APP_SCHEME,
  createSecretClipboard,
  isAllowedNavigation,
  resolveStaticFilePath,
  validateApiBaseUrl,
} from "./security";

// --- Constantes ---

const DEFAULT_API_URL = "http://localhost:3001";
const DEFAULT_CLIPBOARD_CLEAR_MS = 30_000;
const MAX_CLIPBOARD_LENGTH = 16_384;
const IPC_COPY_SECRET = "clipboard:copy-secret";
const IPC_VAULT_LOCK = "vault:lock";
const FORWARDED_REQUEST_HEADERS = ["authorization", "content-type", "x-csrf-token", "accept"];

const WINDOW_CONFIG = {
  width: 1100,
  height: 760,
  minWidth: 420,
  minHeight: 600,
  title: "PassSafer",
  autoHideMenuBar: true,
};

// Necessário antes de app.whenReady() para o protocolo app:// suportar fetch e rotas SPA.
protocol.registerSchemesAsPrivileged([
  {
    scheme: APP_SCHEME,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
    },
  },
]);

// --- Estado global do processo principal ---

let mainWindow: BrowserWindow | null = null;

const secretClipboard = createSecretClipboard({
  writeText: (text) => clipboard.writeText(text),
  readText: () => clipboard.readText(),
  clear: () => clipboard.clear(),
});

// --- Configuração ---

function readApiUrlFromUserConfig(): string | undefined {
  const configPath = path.join(app.getPath("userData"), "config.json");
  if (!fs.existsSync(configPath)) return undefined;

  try {
    const parsed = JSON.parse(fs.readFileSync(configPath, "utf8")) as { apiUrl?: unknown };
    return typeof parsed.apiUrl === "string" && parsed.apiUrl.trim()
      ? parsed.apiUrl.trim()
      : undefined;
  } catch {
    return undefined;
  }
}

function loadConfiguredApiUrl(): URL {
  const rawUrl = process.env.PASS_SAFER_API_URL?.trim() || readApiUrlFromUserConfig() || DEFAULT_API_URL;
  return validateApiBaseUrl(rawUrl, app.isPackaged);
}

function getDevServerUrl(): URL | null {
  if (app.isPackaged) return null;
  const raw = process.env.PASS_SAFER_DEV_URL?.trim();
  return raw ? validateApiBaseUrl(raw, false) : null;
}

function getFrontendDistDir(): string {
  return app.isPackaged
    ? path.join(process.resourcesPath, "frontend")
    : path.resolve(__dirname, "..", "..", "frontend", "dist");
}

// --- Protocolo app:// e proxy /api/* ---

async function forwardApiRequest(request: Request, reqUrl: URL, apiBaseUrl: URL): Promise<Response> {
  const targetUrl = new URL(`${reqUrl.pathname}${reqUrl.search}`, apiBaseUrl);
  const headers = new Headers();

  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  const init: RequestInit = {
    method: request.method,
    headers,
    credentials: "include",
  };

  if (request.method !== "GET" && request.method !== "HEAD") {
    const body = await request.arrayBuffer();
    if (body.byteLength > 0) {
      init.body = body;
    }
  }

  return session.defaultSession.fetch(targetUrl.toString(), init);
}

function registerAppProtocol(apiBaseUrl: URL, frontendDir: string): void {
  protocol.handle(APP_SCHEME, async (request) => {
    const reqUrl = new URL(request.url);
    const isApiRequest = reqUrl.pathname === "/api" || reqUrl.pathname.startsWith("/api/");

    if (isApiRequest) {
      return forwardApiRequest(request, reqUrl, apiBaseUrl);
    }

    const filePath = resolveStaticFilePath(frontendDir, reqUrl.pathname);
    return net.fetch(pathToFileURL(filePath).toString());
  });
}

// --- Janela principal ---

function createMainWindow(devServerUrl: URL | null): void {
  const devOrigin = devServerUrl?.origin ?? null;

  mainWindow = new BrowserWindow({
    ...WINDOW_CONFIG,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      devTools: !app.isPackaged,
    },
  });

  mainWindow.setContentProtection(true);

  if (app.isPackaged) {
    Menu.setApplicationMenu(null);
  }

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  mainWindow.webContents.on("will-navigate", (event, targetUrl) => {
    if (!isAllowedNavigation(targetUrl, devOrigin)) {
      event.preventDefault();
    }
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  const entryUrl = devServerUrl ? devServerUrl.toString() : `${APP_ORIGIN}/`;
  void mainWindow.loadURL(entryUrl);
}

// --- IPC e proteção do cofre ---

function lockVault(): void {
  secretClipboard.dispose();
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(IPC_VAULT_LOCK);
  }
}

function registerIpcHandlers(): void {
  ipcMain.handle(IPC_COPY_SECRET, (_event, text: unknown, clearAfterMs?: unknown) => {
    if (typeof text !== "string" || text.length === 0 || text.length > MAX_CLIPBOARD_LENGTH) {
      throw new Error("Conteúdo inválido para área de transferência.");
    }

    const timeout =
      typeof clearAfterMs === "number" && Number.isFinite(clearAfterMs)
        ? clearAfterMs
        : DEFAULT_CLIPBOARD_CLEAR_MS;

    secretClipboard.copySecret(text, timeout);
  });
}

function registerSystemSecurityListeners(): void {
  session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => {
    callback(false);
  });

  powerMonitor.on("lock-screen", lockVault);
  powerMonitor.on("suspend", lockVault);
}

// --- Ciclo de vida da aplicação ---

app.whenReady().then(() => {
  const apiBaseUrl = loadConfiguredApiUrl();
  const devServerUrl = getDevServerUrl();
  const frontendDir = getFrontendDistDir();

  registerSystemSecurityListeners();
  registerAppProtocol(apiBaseUrl, frontendDir);
  registerIpcHandlers();
  createMainWindow(devServerUrl);

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow(devServerUrl);
    }
  });
});

app.on("before-quit", () => {
  secretClipboard.dispose();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
