export interface SwHandle {
  /** Activates the waiting worker; the page reloads when control changes. */
  applyUpdate: () => void;
}

/** Registers the shell-only service worker. Production builds only; no private data is involved. */
export function registerServiceWorker(
  onUpdateReady: () => void,
): SwHandle | null {
  if (!("serviceWorker" in navigator)) return null;
  let waiting: ServiceWorker | null = null;
  const announce = (worker: ServiceWorker | null) => {
    if (worker && navigator.serviceWorker.controller) {
      waiting = worker;
      onUpdateReady();
    }
  };
  navigator.serviceWorker
    .register(new URL("sw.js", document.baseURI))
    .then((reg) => {
      announce(reg.waiting);
      reg.addEventListener("updatefound", () => {
        const worker = reg.installing;
        worker?.addEventListener("statechange", () => {
          if (worker.state === "installed") announce(worker);
        });
      });
    })
    .catch(() => {
      /* registration failure leaves the app working online without caching */
    });
  let reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (reloading) return;
    reloading = true;
    window.location.reload();
  });
  return { applyUpdate: () => waiting?.postMessage({ type: "SKIP_WAITING" }) };
}
