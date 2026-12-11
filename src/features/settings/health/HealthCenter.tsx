import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { useLocale, useT } from "../../../shared/i18n/locale-context";
import type { MessageKey } from "../../../shared/i18n/messages";
import { formatSyncTime } from "../../../shared/lib/format-sync-time";
import {
  useSession,
  useSessionController,
} from "../../../shared/session/session-context";
import { Button } from "../../../shared/ui/Button";
import {
  AlertTriangle,
  ChevronDown,
  CheckCircle,
  CircleAlert,
  RefreshCw,
} from "../../../shared/ui/icons";
import { buildHealth, problemsOf, type HealthState } from "./health-model";
import { HealthProblems } from "./HealthProblems";

const STATE_ICON = {
  healthy: CheckCircle,
  partial: AlertTriangle,
  failure: CircleAlert,
} as const;
const STATE_TONE: Record<HealthState, string> = {
  healthy: "text-[var(--color-income)]",
  partial: "text-[var(--color-warning)]",
  failure: "text-[var(--color-expense)]",
};

/**
 * Central de saúde da integração (#166), dentro de Configurações: resumo → áreas → problemas.
 * Somente leitura: a ação orienta a corrigir a planilha e usa o controle de atualização existente.
 */
export function HealthCenter() {
  const t = useT();
  const locale = useLocale();
  const session = useSession();
  const controller = useSessionController();
  const health = buildHealth(session);
  const wanted = (useLocation().state as { focus?: string } | null)?.focus;
  const details = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (wanted === "health" && details.current) {
      details.current.open = true;
      details.current.scrollIntoView?.({ block: "start" });
      details.current.querySelector("summary")?.focus();
    }
  }, [wanted]);
  if (session.mode !== "private") return null;
  const at = (ms: number) => formatSyncTime(ms, locale, Date.now());
  const State = health ? STATE_ICON[health.state] : null;
  const rejected = health?.rejected ? problemsOf(health.rejected) : [];
  const attemptText = health?.attempt
    ? `${at(health.attempt.at)} — ${t(`health.attempt.${health.attempt.outcome}` as MessageKey)}`
    : "—";
  return (
    <details
      ref={details}
      id="health"
      className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)]"
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 p-3 font-semibold">
        <ChevronDown size={16} aria-hidden="true" />
        {t("health.title")}
        {health && State && (
          <span
            className={`ml-auto inline-flex items-center gap-1 text-sm ${STATE_TONE[health.state]}`}
          >
            <State size={16} aria-hidden="true" />
            {t(`health.state.${health.state}` as MessageKey)}
          </span>
        )}
      </summary>
      <div className="grid gap-4 p-3 pt-0">
        <p className="m-0 text-sm text-[var(--color-muted)]">
          {t("health.intro")}
        </p>
        {!health ? (
          <p className="m-0 text-sm">{t("health.noData")}</p>
        ) : (
          <>
            <dl className="m-0 grid gap-1 text-sm">
              <div>
                <dt className="inline font-semibold">
                  {t("health.fresh.label")}:{" "}
                </dt>
                <dd className="m-0 inline">
                  {t(`health.fresh.${health.freshness}` as MessageKey)}
                </dd>
              </div>
              <div>
                <dt className="inline font-semibold">
                  {t("health.lastValid")}:{" "}
                </dt>
                <dd className="m-0 inline">
                  {health.lastValidAt === null
                    ? t("health.never")
                    : at(health.lastValidAt)}
                </dd>
              </div>
              <div>
                <dt className="inline font-semibold">
                  {t("health.lastAttempt")}:{" "}
                </dt>
                <dd className="m-0 inline">{attemptText}</dd>
              </div>
              {health.excluded > 0 && (
                <div>
                  <dt className="inline font-semibold">
                    {t("health.excluded")}:{" "}
                  </dt>
                  <dd className="m-0 inline">{health.excluded}</dd>
                </div>
              )}
            </dl>
            {health.freshness === "stale" && (
              <p
                role="status"
                className="m-0 text-sm text-[var(--color-warning)]"
              >
                {t("health.stale")}
              </p>
            )}
            <div>
              <Button
                variant="secondary"
                disabled={health.freshness === "syncing"}
                aria-busy={health.freshness === "syncing"}
                onClick={() => void controller.refresh("manual")}
              >
                <RefreshCw size={16} aria-hidden="true" />
                {t("health.refresh")}
              </Button>
            </div>
            <section aria-labelledby="health-areas" className="grid gap-2">
              <h4 id="health-areas" className="m-0 text-sm font-semibold">
                {t("health.areas")}
              </h4>
              <ul className="m-0 grid list-none gap-1 p-0 text-sm">
                {health.areas.map((a) => (
                  <li key={a.module} className="flex flex-wrap gap-x-2">
                    <span className="font-semibold">
                      {t(`health.module.${a.module}` as MessageKey)}
                    </span>
                    <span>{t(`health.coverage.${a.lists}` as MessageKey)}</span>
                    {a.totals !== a.lists && a.totals !== "available" && (
                      <span className="text-[var(--color-muted)]">
                        ({t(`health.coverage.${a.totals}` as MessageKey)})
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
            <section aria-labelledby="health-problems" className="grid gap-2">
              <h4 id="health-problems" className="m-0 text-sm font-semibold">
                {t("health.problems")}
              </h4>
              {health.problems.length ? (
                <HealthProblems problems={health.problems} />
              ) : (
                <p className="m-0 text-sm">{t("health.healthy")}</p>
              )}
            </section>
            {rejected.length > 0 && (
              <section aria-labelledby="health-rejected" className="grid gap-2">
                <h4 id="health-rejected" className="m-0 text-sm font-semibold">
                  {t("health.lastAttempt")}: {t("health.attempt.rejected")}
                </h4>
                <HealthProblems problems={rejected} />
              </section>
            )}
          </>
        )}
      </div>
    </details>
  );
}
