import { contextBridge, ipcRenderer } from "electron";

const IPC_COPY_SECRET = "clipboard:copy-secret";
const IPC_VAULT_LOCK = "vault:lock";
const DEFAULT_CLIPBOARD_CLEAR_MS = 30_000;

const desktopApi = {
  isDesktop: true as const,

  copySecret(text: string, clearAfterMs = DEFAULT_CLIPBOARD_CLEAR_MS): Promise<void> {
    return ipcRenderer.invoke(IPC_COPY_SECRET, text, clearAfterMs);
  },

  onVaultLock(callback: () => void): () => void {
    const listener = () => callback();
    ipcRenderer.on(IPC_VAULT_LOCK, listener);
    return () => ipcRenderer.removeListener(IPC_VAULT_LOCK, listener);
  },
};

contextBridge.exposeInMainWorld("passSaferDesktop", desktopApi);
