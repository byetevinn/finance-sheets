import { useLocale, useT } from "../../shared/i18n/locale-context";
import type { MessageKey } from "../../shared/i18n/messages";
import { CurrencyText } from "../../shared/ui/CurrencyText";
import { DueInfo } from "../../shared/ui/DueInfo";
import { StatusBadge } from "../../shared/ui/StatusBadge";
import type { PayableBucket } from "../payables/lib/payables-model";
import type { PersonRow } from "./lib/people-model";

const BADGE: Record<
  PayableBucket,
  {
    status: "overdue" | "undated" | "pending" | "paid" | "unknown";
    key: MessageKey;
  }
> = {
  late: { status: "overdue", key: "status.overdue" },
  undated: { status: "undated", key: "status.undated" },
  open: { status: "pending", key: "status.pending" },
  paid: { status: "paid", key: "status.paid" },
  unknown: { status: "unknown", key: "status.unknown" },
};

/** Payables owed to this person (creditor) with the Payables model's balances and due dates. */
export function PersonPayables({ row }: { row: PersonRow }) {
  const t = useT();
  const locale = useLocale();
  const money = (c: number | null) => (
    <CurrencyText cents={c} locale={locale} />
  );
  if (row.payable.state === "unavailable")
    return (
      <p role="alert" className="m-0 text-sm text-[var(--color-warning)]">
        {t("people.payUnavailable")}
      </p>
    );
  return (
    <div className="grid gap-4 text-sm">
      <p className="m-0 flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-[var(--color-muted)]">
          {t("people.pay.total")}
        </span>
        <strong className="text-lg tabular-nums">
          {money(row.payable.cents)}
        </strong>
      </p>
      {row.payables.length === 0 ? (
        <p className="m-0 text-[var(--color-muted)]">{t("people.pay.empty")}</p>
      ) : (
        <ul className="m-0 grid list-none gap-2 p-0">
          {row.payables.map((p) => (
            <li
              key={p.payable.id}
              className="grid gap-1 rounded-lg border border-[var(--color-border-subtle)] p-3"
            >
              <span className="flex flex-wrap items-baseline justify-between gap-2">
                <strong className="min-w-0 break-words">
                  {p.payable.description ?? "—"}
                </strong>
                <strong className="tabular-nums">
                  {money(p.payable.balanceCents)}
                </strong>
              </span>
              <span className="flex flex-wrap items-center gap-2">
                <StatusBadge
                  status={BADGE[p.bucket].status}
                  label={t(BADGE[p.bucket].key)}
                />
                <DueInfo
                  date={p.payable.dueDate}
                  kind={p.kind}
                  late={p.bucket === "late"}
                />
              </span>
              <span className="text-xs text-[var(--color-muted)]">
                {t("pay.paid")}: {money(p.payable.paidCents)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
