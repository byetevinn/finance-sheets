import type { IntegrationDiagnostic } from "../../../domain/availability";
import { useLocale, useT } from "../../../shared/i18n/locale-context";
import type { MessageKey } from "../../../shared/i18n/messages";
import { locationRef } from "../../../shared/lib/diagnostic-format";
import {
  categoryLabel,
  diagnosticSummary,
} from "../../../shared/ui/IntegrationDiagnostics";
import { AlertTriangle, CircleAlert } from "../../../shared/ui/icons";
import type { Problem } from "./health-model";

const MAX_LISTED = 50;

/** Telas por rótulo; nunca nomes, IDs ou valores. */
function ModuleList({ keys }: { keys: Problem["lists"] }) {
  const t = useT();
  return (
    <>
      {keys.map((k) => t(`health.module.${k}` as MessageKey)).join(", ") || "—"}
    </>
  );
}

function ProblemDetail({ problem }: { problem: Problem }) {
  const t = useT();
  const locale = useLocale();
  const d: IntegrationDiagnostic = problem.diagnostic;
  const scope = d.scope ?? "sheet";
  const refs = (d.locations ?? [])
    .map(locationRef)
    .filter((r): r is string => !!r);
  const pt = locale === "pt-BR";
  return (
    <dl className="m-0 grid gap-1 pt-2 text-sm">
      <div>
        <dt className="inline font-semibold">{t("health.location")}: </dt>
        <dd className="m-0 inline">
          {refs.length
            ? refs.join(", ") + ((d.count ?? 0) > refs.length ? "…" : "")
            : t("health.noLocation")}
        </dd>
      </div>
      <div>
        <dt className="inline font-semibold">{t("health.impact")}: </dt>
        <dd className="m-0 inline">
          {t(`health.impact.${scope}` as MessageKey)}{" "}
          <span className="text-[var(--color-muted)]">
            ({pt ? "listas" : "lists"}: <ModuleList keys={problem.lists} />;{" "}
            {pt ? "totais" : "totals"}: <ModuleList keys={problem.totals} />)
          </span>
        </dd>
      </div>
      <div>
        <dt className="inline font-semibold">{t("health.action")}: </dt>
        <dd className="m-0 inline">{t("health.action.fix")}</dd>
      </div>
    </dl>
  );
}

/** Lista hierárquica: resumo visível, detalhe técnico sob demanda (teclado e toque nativos). */
export function HealthProblems({ problems }: { problems: Problem[] }) {
  const t = useT();
  const locale = useLocale();
  const pt = locale === "pt-BR";
  return (
    <ul className="m-0 grid list-none gap-2 p-0">
      {problems.slice(0, MAX_LISTED).map((problem, index) => {
        const d = problem.diagnostic;
        const Icon = d.severity === "warning" ? AlertTriangle : CircleAlert;
        const summary = diagnosticSummary(d, pt);
        return (
          <li
            key={`${d.sheet}-${d.field}-${d.category}-${index}`}
            className="rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface)]"
          >
            <details className="group">
              <summary className="flex min-h-11 cursor-pointer list-none flex-wrap items-center gap-x-2 gap-y-1 p-3 text-sm">
                <Icon
                  size={16}
                  aria-hidden="true"
                  className={
                    d.severity === "warning"
                      ? "text-[var(--color-warning)]"
                      : "text-[var(--color-expense)]"
                  }
                />
                <span className="font-semibold">
                  {d.sheet}
                  {d.field ? ` · ${d.field}` : ""}
                </span>
                <span>
                  {t(`health.scope.${d.scope ?? "sheet"}` as MessageKey)} —{" "}
                  {categoryLabel(d.category, pt)}
                </span>
                {summary && (
                  <span className="text-[var(--color-muted)]">({summary})</span>
                )}
              </summary>
              <div className="px-3 pb-3">
                <ProblemDetail problem={problem} />
              </div>
            </details>
          </li>
        );
      })}
    </ul>
  );
}
