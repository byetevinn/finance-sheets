import { useEffect, useState, useSyncExternalStore } from "react";
import { useT } from "../../shared/i18n/locale-context";
import { Button } from "../../shared/ui/Button";
import { registerServiceWorker, type SwHandle } from "./register-sw";

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

export function useOnline(): boolean {
  return useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
}

/** Offline notice and update prompt. Neither reads nor stores financial data. */
export function PwaStatus() {
  const t = useT();
  const online = useOnline();
  const [handle, setHandle] = useState<SwHandle | null>(null);
  const [updateReady, setUpdateReady] = useState(false);

  useEffect(() => {
    if (!import.meta.env.PROD) return;
    setHandle(registerServiceWorker(() => setUpdateReady(true)));
  }, []);

  return (
    <div className="grid gap-2 empty:hidden">
      {!online && (
        <p
          role="status"
          className="m-0 rounded-lg border border-[var(--color-warning)] bg-[var(--tint-warning)] p-3 text-sm text-[var(--color-warning)]"
        >
          {t("pwa.offline")}
        </p>
      )}
      {updateReady && (
        <div
          role="status"
          className="flex flex-wrap items-center gap-3 rounded-lg border border-[var(--color-primary)] p-3 text-sm"
        >
          <span>{t("pwa.update")}</span>
          <Button variant="secondary" onClick={() => handle?.applyUpdate()}>
            {t("pwa.updateAction")}
          </Button>
        </div>
      )}
    </div>
  );
}
