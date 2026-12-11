import { useLocale, useT } from "../../shared/i18n/locale-context";
import { formatSyncTime } from "../../shared/lib/format-sync-time";
import {
  useSession,
  useSessionController,
} from "../../shared/session/session-context";
import { Button } from "../../shared/ui/Button";
import { RefreshCw } from "../../shared/ui/icons";
import { HealthCenter } from "./health/HealthCenter";

/**
 * Connection, last update, automatic sign-in and the existing health center (#166). Everything
 * shown is real session state; there is no backup or Calendar here because neither exists.
 */
export function IntegrationSection() {
  const t = useT();
  const locale = useLocale();
  const controller = useSessionController();
  const s = useSession();
  const mode = s.mode ?? "none";
  const syncing = s.syncStatus === "syncing";
  return (
    <div className="grid max-w-xl gap-4">
      <dl className="m-0 grid gap-2 text-sm">
        <div>
          <dt className="inline font-semibold">
            {t("cfg.integration.status")}:{" "}
          </dt>
          <dd className="m-0 inline">{t(`cfg.integration.state.${mode}`)}</dd>
        </div>
        {s.mode === "private" && (
          <div>
            <dt className="inline font-semibold">
              {t("cfg.integration.updated")}:{" "}
            </dt>
            <dd className="m-0 inline">
              {s.lastSyncedAt === null
                ? t("cfg.integration.updatedNever")
                : formatSyncTime(s.lastSyncedAt, locale, Date.now())}
            </dd>
          </div>
        )}
        {s.mode !== "demo" && (
          <div>
            <dt className="inline font-semibold">
              {t("cfg.integration.auto")}:{" "}
            </dt>
            <dd className="m-0 inline">
              {t(
                s.account
                  ? "cfg.integration.auto.on"
                  : "cfg.integration.auto.off",
              )}
            </dd>
          </div>
        )}
      </dl>
      {s.mode === "private" && s.phase === "ready" && (
        <div>
          <Button
            variant="secondary"
            disabled={syncing}
            aria-busy={syncing}
            onClick={() => void controller.refresh("manual")}
          >
            <RefreshCw size={16} aria-hidden="true" />
            {t("cfg.integration.refresh")}
          </Button>
        </div>
      )}
      <HealthCenter />
      <details className="rounded-xl border border-[var(--color-border-subtle)] p-3 text-sm">
        <summary className="min-h-11 cursor-pointer font-semibold leading-[2.75rem]">
          {t("cfg.integration.technical")}
        </summary>
        <p className="m-0 pb-1">
          {t(
            controller.hasPublishedConfig
              ? "cfg.integration.config.published"
              : "cfg.integration.config.manual",
          )}
          . {t("cfg.integration.technicalBody")}
        </p>
      </details>
    </div>
  );
}
