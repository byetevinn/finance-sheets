import { moduleAvailable } from "../../domain/availability";
import { useLocale, useT } from "../../shared/i18n/locale-context";
import type { MessageKey } from "../../shared/i18n/messages";
import type { SnapshotView } from "../../shared/lib/snapshot-view";
import { CurrencyText } from "../../shared/ui/CurrencyText";
import { StatusBadge } from "../../shared/ui/StatusBadge";
import {
  debtBuckets,
  type DebtBucket,
} from "../receivables/lib/receivables-model";
import { CopySummaryAction } from "../receivables/copy/CopySummaryDialog";
import type { PersonRow } from "./lib/people-model";

const BADGE: Record<
  DebtBucket,
  { status: "overdue" | "undated" | "pending" | "paid"; key: MessageKey }
> = {
  overdue: { status: "overdue", key: "status.overdue" },
  undated: { status: "undated", key: "status.undated" },
  scheduled: { status: "pending", key: "dash.scheduled" },
  paid: { status: "paid", key: "status.paid" },
};

/** The person's individual debts with the Receivables model's balances; groups are context only. */
export function PersonReceivables({
  snapshot,
  row,
  stale,
}: {
  snapshot: SnapshotView;
  row: PersonRow;
  stale: boolean;
}) {
  const t = useT();
  const locale = useLocale();
  const money = (c: number | null) => (
    <CurrencyText cents={c} locale={locale} />
  );
  if (row.receivable.state === "unavailable")
    return (
      <p role="alert" className="m-0 text-sm text-[var(--color-warning)]">
        {t("people.recUnavailable")}
      </p>
    );
  return (
    <div className="grid gap-4 text-sm">
      <p className="m-0 flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-[var(--color-muted)]">
          {t("people.rec.total")}
        </span>
        <strong className="text-lg tabular-nums">
          {money(row.receivable.cents)}
        </strong>
      </p>
      {row.debts.length > 0 && moduleAvailable(snapshot, "copy") && (
        <div>
          <CopySummaryAction
            snapshot={snapshot}
            personId={row.person.id}
            stale={stale}
          />
        </div>
      )}
      {row.debts.length === 0 ? (
        <p className="m-0 text-[var(--color-muted)]">{t("people.rec.empty")}</p>
      ) : (
        <ul className="m-0 grid list-none gap-2 p-0">
          {row.debts.map((d) => {
            const buckets = debtBuckets(d.debt);
            return (
              <li
                key={d.debt.id}
                className="grid gap-1 rounded-lg border border-[var(--color-border-subtle)] p-3"
              >
                <span className="flex flex-wrap items-baseline justify-between gap-2">
                  <strong className="min-w-0 break-words">
                    {d.debt.description ?? "—"}
                  </strong>
                  <strong className="tabular-nums">
                    {money(d.debt.balanceCents)}
                  </strong>
                </span>
                {d.group?.name && (
                  <span className="text-xs text-[var(--color-muted)]">
                    {t("people.rec.group")}: {d.group.name}
                  </span>
                )}
                <span className="flex flex-wrap gap-1">
                  {buckets.map((b) => (
                    <StatusBadge
                      key={b}
                      status={BADGE[b].status}
                      label={t(BADGE[b].key)}
                    />
                  ))}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
