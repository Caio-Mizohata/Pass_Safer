/// <reference types="vite/client" />

interface PassSaferDesktopBridge {
  readonly isDesktop: true;
  copySecret: (text: string, clearAfterMs?: number) => Promise<void>;
  onVaultLock: (callback: () => void) => () => void;
}

declare global {
  interface Window {
    passSaferDesktop?: PassSaferDesktopBridge;
  }
}

export {};
