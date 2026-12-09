import type { ComponentType } from "react";
import { useLocale, useT } from "../../shared/i18n/locale-context";
import type { MessageKey } from "../../shared/i18n/messages";
import { CurrencyText } from "../../shared/ui/CurrencyText";
import {
  AlertTriangle,
  ArrowLeftRight,
  CalendarClock,
  ChevronRight,
  CircleHelp,
  type IconProps,
} from "../../shared/ui/icons";
import { EmptyState } from "../../shared/ui/EmptyState";
import { HelpTip } from "../../shared/ui/Tooltip";
import type { SearchTarget } from "../search/search-index";
import type { AttentionItem, AttentionKind } from "./lib/attention";

const ICON: Record<AttentionKind, ComponentType<IconProps>> = {
  overdueReceivables: AlertTriangle,
  overduePayables: AlertTriangle,
  upcoming: CalendarClock,
  undatedReceivables: CircleHelp,
  undatedPayables: CircleHelp,
  pendingSettlements: ArrowLeftRight,
};

/**
 * Counts and drill-down. Rows are links only when a real destination exists (`onDrill`); otherwise
 * they are plain text. The destination opens the list with the filter that reproduces the count.
 */
export function AttentionCenter({
  items,
  onDrill,
}: {
  items: AttentionItem[];
  onDrill?: (target: SearchTarget) => void;
}) {
  const t = useT();
  const locale = useLocale();
  return (
    <section aria-labelledby="dash-attention" className="grid gap-3">
      <div className="flex items-center gap-2">
        <h3 id="dash-attention" className="font-semibold">
          {t("dash.attention")}
        </h3>
        <HelpTip label={t("dash.help.label")} text={t("dash.attention.help")} />
      </div>
      {items.length === 0 ? (
        <EmptyState title={t("dash.attention.empty")} />
      ) : (
        <ul className="m-0 grid list-none grid-cols-[minmax(0,1fr)] gap-2 p-0 sm:grid-cols-2">
          {items.map((it) => {
            const Icon = ICON[it.kind];
            const label = t(`dash.attention.${it.kind}` as MessageKey);
            const body = (
              <>
                <span className="flex min-w-0 items-center gap-2">
                  <Icon size={18} aria-hidden="true" />
                  <span className="min-w-0 text-left font-semibold">
                    {label}
                    {(it.uncertainCount ?? 0) > 0 && (
                      <span className="block text-xs font-normal text-[var(--color-muted)]">
                        +{it.uncertainCount} {t("dash.attention.uncertain")}
                      </span>
                    )}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  {it.cents !== undefined && (
                    <span className="text-sm tabular-nums text-[var(--color-muted)]">
                      <CurrencyText cents={it.cents} locale={locale} />
                    </span>
                  )}
                  <strong className="tabular-nums">{it.count}</strong>
                  <span className="text-xs text-[var(--color-muted)]">
                    {t(`dash.unit.${it.unit}` as MessageKey)}
                  </span>
                  {onDrill && <ChevronRight size={16} aria-hidden="true" />}
                </span>
              </>
            );
            const cls =
              "fs-card flex w-full min-w-0 items-center justify-between gap-3 p-3";
            return (
              <li key={it.kind}>
                {onDrill ? (
                  <button
                    type="button"
                    onClick={() => onDrill(it.target)}
                    aria-label={`${label}: ${it.count} ${t(`dash.unit.${it.unit}` as MessageKey)}. ${t("dash.attention.open")}`}
                    className={`${cls} fs-card--interactive`}
                  >
                    {body}
                  </button>
                ) : (
                  <div className={cls}>{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
