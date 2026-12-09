import { useLocale, useT } from "../i18n/locale-context";
import { formatSyncTime } from "../lib/format-sync-time";
import { Tooltip } from "../ui/Tooltip";
import { RefreshCw } from "../ui/icons";
import { useSession, useSessionController } from "./session-context";

/** Text status: never invents a time; "Last updated" only after a real successful load. */
export function SyncStatusText({ className = "" }: { className?: string }) {
  const t = useT();
  const locale = useLocale();
  const s = useSession();
  if (s.mode !== "private" || s.phase !== "ready") return null;
  const text =
    s.syncStatus === "syncing"
      ? t("sync.refreshing")
      : s.lastSyncedAt === null
        ? t("sync.never")
        : `${t("sync.lastUpdated")}: ${formatSyncTime(s.lastSyncedAt, locale, Date.now())}`;
  return (
    <span
      role="status"
      className={`text-xs text-[var(--color-muted)] ${className}`}
    >
      {text}
    </span>
  );
}

/** Discreet header action: refresh without reload or login while the token is valid. */
export function SyncControl() {
  const t = useT();
  const controller = useSessionController();
  const s = useSession();
  if (s.mode !== "private" || s.phase !== "ready") return null;
  const syncing = s.syncStatus === "syncing";
  const label = syncing ? t("sync.refreshing") : t("sync.refresh");
  return (
    <div className="flex items-center gap-2">
      <SyncStatusText className="hidden md:inline" />
      <Tooltip text={label}>
        <button
          type="button"
          aria-label={label}
          aria-busy={syncing}
          disabled={syncing}
          onClick={() => void controller.refresh("manual")}
          className="inline-flex min-h-10 min-w-10 items-center justify-center fs-control min-w-11 disabled:cursor-not-allowed"
        >
          <RefreshCw
            size={18}
            className={syncing ? "animate-spin motion-reduce:animate-none" : ""}
          />
        </button>
      </Tooltip>
    </div>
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
        {t(s.syncError === "offline" ? "sync.offline" : "sync.failed")} {when}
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
