import { useState, type ComponentType } from "react";
import { useLocale, useT } from "../../shared/i18n/locale-context";
import type { MessageKey } from "../../shared/i18n/messages";
import { CurrencyText } from "../../shared/ui/CurrencyText";
import { DueInfo } from "../../shared/ui/DueInfo";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  CheckCircle,
  ChevronDown,
  type IconProps,
} from "../../shared/ui/icons";
import { StatusBadge } from "../../shared/ui/StatusBadge";
import type { AgendaItem, AgendaKind } from "./lib/agenda-model";
import { weekday } from "./lib/agenda-format";

export const KIND_ICON: Record<AgendaKind, ComponentType<IconProps>> = {
  receivable: ArrowDownLeft,
  receipt: CheckCircle,
  payable: ArrowUpRight,
  payment: CheckCircle,
  event: CalendarDays,
};
const KIND_KEY: Record<AgendaKind, MessageKey> = {
  receivable: "agenda.kind.receivable",
  receipt: "agenda.kind.receipt",
  payable: "agenda.kind.payable",
  payment: "agenda.kind.payment",
  event: "agenda.kind.event",
};
/** A settled obligation is not a dated receipt/payment: the two have different labels. */
export function kindKey(item: AgendaItem): MessageKey {
  if (item.settled && item.kind === "receivable")
    return "agenda.kind.receivableSettled";
  if (item.settled && item.kind === "payable")
    return "agenda.kind.payableSettled";
  return KIND_KEY[item.kind];
}
export const STATUS_KEY: Record<AgendaItem["status"], MessageKey> = {
  paid: "status.paid",
  pending: "status.pending",
  overdue: "status.overdue",
  undated: "status.undated",
  provisional: "status.provisional",
  unknown: "status.unknown",
};

/** One entry; details on demand (disclosure button), status always text + icon. */
export function AgendaRow({
  item,
  showDay = true,
}: {
  item: AgendaItem;
  showDay?: boolean;
}) {
  const t = useT();
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const Icon = KIND_ICON[item.kind];
  const money = (c: number | null) => (
    <CurrencyText cents={c} locale={locale} />
  );
  const hasDetails = item.kind !== "event";
  return (
    <li className="fs-card grid gap-2 rounded-[var(--radius-lg)] p-3">
      <button
        type="button"
        aria-expanded={hasDetails ? open : undefined}
        disabled={!hasDetails}
        onClick={() => setOpen((o) => !o)}
        className="fs-hover grid w-full min-w-0 grid-cols-[1fr_auto] items-start gap-x-3 gap-y-1 rounded-lg p-1 text-left disabled:cursor-default"
      >
        <span className="grid min-w-0 gap-1">
          <span className="flex min-w-0 items-center gap-2 text-xs font-semibold text-[var(--color-muted)]">
            <Icon size={14} aria-hidden="true" />
            {t(kindKey(item))}
            {showDay && item.date && (
              <span className="font-normal">
                · {weekday(item.date, locale, "short")}
              </span>
            )}
          </span>
          <span className="truncate font-semibold">{item.title ?? "—"}</span>
          <span className="truncate text-sm text-[var(--color-muted)]">
            {item.personName ?? t("agenda.noPerson")}
          </span>
          {(item.kind === "receivable" || item.kind === "payable") && (
            <span className="text-sm">
              <DueInfo
                date={item.date}
                kind={item.dueKind}
                late={item.status === "overdue"}
              />
            </span>
          )}
        </span>
        <span className="grid justify-items-end gap-1">
          {item.kind === "event" ? (
            <span className="text-xs text-[var(--color-muted)]">
              {t("agenda.provisionalNote")}
            </span>
          ) : (
            <span className="font-bold tabular-nums">
              {money(item.amountCents)}
            </span>
          )}
          <StatusBadge
            status={item.status}
            label={t(STATUS_KEY[item.status])}
          />
          {item.uncertain && (
            <span className="text-xs font-semibold text-[var(--color-warning)]">
              {t("agenda.uncertainBadge")}
            </span>
          )}
          {hasDetails && (
            <ChevronDown
              size={16}
              aria-hidden="true"
              className={open ? "rotate-180" : ""}
            />
          )}
        </span>
      </button>
      {open && hasDetails && (
        <dl className="grid grid-cols-2 gap-2 border-t border-[var(--color-border-subtle)] pt-2 text-sm">
          {item.uncertain && (
            <>
              <dt className="text-[var(--color-muted)]">
                {t("agenda.uncertainBadge")}
              </dt>
              <dd>{t(`agenda.uncertain.${item.uncertain}`)}</dd>
            </>
          )}
          {item.installmentNumber !== null && (
            <>
              <dt className="text-[var(--color-muted)]">
                {t("agenda.installment")}
              </dt>
              <dd>{item.installmentNumber}</dd>
            </>
          )}
          {(item.kind === "receivable" || item.kind === "payable") && (
            <>
              <dt className="text-[var(--color-muted)]">
                {t("agenda.expected")}
              </dt>
              <dd>{money(item.expectedCents)}</dd>
              <dt className="text-[var(--color-muted)]">
                {t("agenda.realized")}
              </dt>
              <dd>{money(item.receivedCents)}</dd>
            </>
          )}
        </dl>
      )}
    </li>
  );
}
