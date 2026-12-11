import { useLocale, useT } from "../i18n/locale-context";
import { formatSyncTime } from "../lib/format-sync-time";
import { Tooltip } from "../ui/Tooltip";
import { RefreshCw } from "../ui/icons";
import { useSession, useSessionController } from "./session-context";

/** Status text: never invents a time; "Last updated" only after a real successful load. */
function useSyncStatusText(): string | null {
  const t = useT();
  const locale = useLocale();
  const s = useSession();
  if (s.mode !== "private" || s.phase !== "ready") return null;
  if (s.syncStatus === "syncing") return t("sync.refreshing");
  return s.lastSyncedAt === null
    ? t("sync.never")
    : `${t("sync.lastUpdated")}: ${formatSyncTime(s.lastSyncedAt, locale, Date.now())}`;
}

/** Header refresh action. Status and last update are on demand (tooltip, touch help and accessible name); failures stay visible in SyncNotice. */
export function SyncControl() {
  const t = useT();
  const controller = useSessionController();
  const s = useSession();
  const status = useSyncStatusText();
  if (status === null) return null;
  const syncing = s.syncStatus === "syncing";
  const label = `${syncing ? t("sync.refreshing") : t("sync.refresh")}. ${status}`;
  return (
    <Tooltip text={label}>
      <button
        type="button"
        aria-label={label}
        aria-busy={syncing}
        disabled={syncing}
        onClick={() => void controller.refresh("manual")}
        className="inline-flex min-h-11 min-w-11 items-center justify-center fs-control disabled:cursor-not-allowed"
      >
        <RefreshCw
          size={18}
          aria-hidden="true"
          className={syncing ? "animate-spin motion-reduce:animate-none" : ""}
        />
      </button>
    </Tooltip>
  );
}

/** Shown above the (previous, in-memory) data when a refresh failed: stale data is never passed off as current. */
export function SyncNotice() {
  const t = useT();
  const locale = useLocale();
  const controller = useSessionController();
  const s = useSession();
  if (s.mode !== "private" || s.syncStatus !== "error") return null;
  const when =
    s.lastSyncedAt === null
      ? ""
      : formatSyncTime(s.lastSyncedAt, locale, Date.now());
  return (
    <div
      role="alert"
      className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-[var(--color-warning)] bg-[var(--tint-warning)] p-3 text-sm text-[var(--color-warning)]"
    >
      <span>
        {t(
          s.syncError === "offline"
            ? "sync.offline"
            : s.syncError === "rejected"
              ? "sync.rejected"
              : "sync.failed",
        )}{" "}
        {when}
      </span>
      <button
        type="button"
        className="min-h-10 rounded-lg border border-current px-3 font-semibold"
        onClick={() => void controller.refresh("manual")}
      >
        {t("sync.retry")}
      </button>
    </div>
  );
}
