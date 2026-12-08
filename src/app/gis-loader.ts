import { useCallback, useEffect, useState } from "react";

/** Official Google Identity Services client. Loaded only on demand, never cached by the service worker. */
export const GIS_URL = "https://accounts.google.com/gsi/client";

export type GisStatus = "idle" | "loading" | "ready" | "unavailable";

interface ScriptLike {
  src: string;
  async: boolean;
  onload: (() => void) | null;
  onerror: (() => void) | null;
  remove(): void;
}
export interface LoaderEnv {
  isReady(): boolean;
  createScript(): ScriptLike;
  append(script: ScriptLike): void;
  setTimeout: (fn: () => void, ms: number) => unknown;
  clearTimeout: (id: unknown) => void;
}

let inflight: Promise<void> | null = null;

/** Resolves when `window.google` exists; rejects on error/timeout so the UI can offer a retry. */
export function loadGoogleIdentity(
  env: LoaderEnv,
  timeoutMs = 10_000,
): Promise<void> {
  if (env.isReady()) return Promise.resolve();
  if (inflight) return inflight;
  inflight = new Promise<void>((resolve, reject) => {
    const script = env.createScript();
    script.src = GIS_URL;
    script.async = true;
    const fail = () => {
      env.clearTimeout(timer);
      script.remove();
      inflight = null;
      reject(new Error("Google Identity Services unavailable"));
    };
    const timer = env.setTimeout(fail, timeoutMs);
    script.onload = () => {
      env.clearTimeout(timer);
      if (env.isReady()) resolve();
      else fail();
    };
    script.onerror = fail;
    env.append(script);
  });
  return inflight;
}

export function resetGisLoaderForTests(): void {
  inflight = null;
}

const browserEnv = (): LoaderEnv => ({
  isReady: () => !!window.google?.accounts?.oauth2,
  createScript: () => document.createElement("script") as unknown as ScriptLike,
  append: (s) => document.head.appendChild(s as unknown as Node),
  setTimeout: (fn, ms) => window.setTimeout(fn, ms),
  clearTimeout: (id) => window.clearTimeout(id as number),
});

/** Starts loading when `enabled` and reports status; login stays disabled until "ready". */
export function useGoogleIdentity(enabled: boolean): {
  status: GisStatus;
  retry: () => void;
} {
  const [status, setStatus] = useState<GisStatus>("idle");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    setStatus("loading");
    loadGoogleIdentity(browserEnv()).then(
      () => alive && setStatus("ready"),
      () => alive && setStatus("unavailable"),
    );
    return () => {
      alive = false;
    };
  }, [enabled, attempt]);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { status, retry };
}

/** Loads the GIS script (no-op when already present). Used by the controlled recovery on reload. */
export const ensureGoogleIdentity = (): Promise<void> =>
  loadGoogleIdentity(browserEnv());
