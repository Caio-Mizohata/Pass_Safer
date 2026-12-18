import fs from "node:fs";
import path from "node:path";

export const APP_SCHEME = "app";
export const APP_HOST = "pass-safer";
export const APP_ORIGIN = `${APP_SCHEME}://${APP_HOST}`;

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);
const MIN_CLIPBOARD_CLEAR_MS = 1_000;
const MAX_CLIPBOARD_CLEAR_MS = 300_000;

export interface ClipboardIO {
  writeText(text: string): void;
  readText(): string;
  clear(): void;
}

// --- Validação de URLs e navegação ---

export function validateApiBaseUrl(rawUrl: string, isPackaged: boolean): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error(`URL da API inválida: ${rawUrl}`);
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Protocolo não suportado para API: ${parsed.protocol}`);
  }

  if (parsed.username || parsed.password) {
    throw new Error("URL da API não pode conter credenciais embutidas.");
  }

  if (isPackaged && parsed.protocol !== "https:" && !LOCAL_HOSTS.has(parsed.hostname)) {
    throw new Error("Em produção, API remota deve usar HTTPS.");
  }

  return parsed;
}

export function isAllowedNavigation(targetUrl: string, devOrigin: string | null): boolean {
  try {
    const parsed = new URL(targetUrl);
    const isAppOrigin = parsed.protocol === `${APP_SCHEME}:` && parsed.host === APP_HOST;
    const isDevOrigin = devOrigin !== null && parsed.origin === devOrigin;
    return isAppOrigin || isDevOrigin;
  } catch {
    return false;
  }
}

// --- Resolução segura de arquivos estáticos (SPA) ---

export function resolveStaticFilePath(frontendDir: string, requestPathname: string): string {
  const rootDir = path.resolve(frontendDir);
  const indexHtml = path.join(rootDir, "index.html");

  let decodedPath: string;
  try {
    decodedPath = decodeURIComponent(requestPathname);
  } catch {
    return indexHtml;
  }

  const relativePath = decodedPath === "/" ? "index.html" : decodedPath.replace(/^\/+/, "");
  const candidate = path.resolve(rootDir, relativePath);

  // Impede path traversal garantindo que o arquivo permanece dentro de frontendDir.
  const isInsideRoot = candidate === rootDir || candidate.startsWith(rootDir + path.sep);
  if (isInsideRoot && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    return candidate;
  }

  return indexHtml;
}

// --- Área de transferência com limpeza automática ---

export function createSecretClipboard(io: ClipboardIO) {
  let clearTimer: ReturnType<typeof setTimeout> | null = null;
  let lastSecret: string | null = null;

  const cancelTimer = () => {
    if (!clearTimer) return;
    clearTimeout(clearTimer);
    clearTimer = null;
  };

  const clearIfUnchanged = () => {
    if (lastSecret !== null && io.readText() === lastSecret) {
      io.clear();
    }
    lastSecret = null;
    clearTimer = null;
  };

  return {
    copySecret(secret: string, clearAfterMs = 30_000): void {
      cancelTimer();
      io.writeText(secret);
      lastSecret = secret;

      const clampedDelay = Math.min(
        Math.max(Math.trunc(clearAfterMs), MIN_CLIPBOARD_CLEAR_MS),
        MAX_CLIPBOARD_CLEAR_MS
      );
      clearTimer = setTimeout(clearIfUnchanged, clampedDelay);
    },

    dispose(): void {
      cancelTimer();
      clearIfUnchanged();
    },
  };
}
