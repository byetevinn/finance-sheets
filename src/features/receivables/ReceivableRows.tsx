import { useLocale, useT } from "../../shared/i18n/locale-context";
import type { MessageKey } from "../../shared/i18n/messages";
import type { SnapshotView } from "../../shared/lib/snapshot-view";
import { sumKnown } from "../../shared/lib/snapshot-view";
import { GroupHeader } from "../../shared/lists/GroupHeader";
import type { Density } from "../../shared/lists/list-model";
import { ListRow } from "../../shared/lists/ListRow";
import { CurrencyText } from "../../shared/ui/CurrencyText";
import { DueInfo } from "../../shared/ui/DueInfo";
import { StatusBadge } from "../../shared/ui/StatusBadge";
import { CopySummaryAction } from "./copy/CopySummaryDialog";
import {
  groupReceivables,
  nextDueInfo,
  type ReceivableGroupBy,
} from "./lib/receivables-organize";
import { debtBuckets, type DebtRow } from "./lib/receivables-model";

const BUCKET_KEY: Record<string, MessageKey> = {
  overdue: "status.overdue",
  undated: "status.undated",
  scheduled: "dash.scheduled",
  paid: "status.paid",
  none: "filter.all",
};

export function ReceivableBadges({ row }: { row: DebtRow }) {
  const t = useT();
  const b = debtBuckets(row.debt);
  return (
    <>
      {b.includes("overdue") && (
        <StatusBadge status="overdue" label={t("status.overdue")} />
      )}
      {b.includes("undated") && (
        <StatusBadge status="undated" label={t("status.undated")} />
      )}
      {b.includes("scheduled") && (
        <StatusBadge status="pending" label={t("dash.scheduled")} />
      )}
      {b.includes("paid") && (
        <StatusBadge status="paid" label={t("status.paid")} />
      )}
    </>
  );
}

export function ReceivableRows({
  snapshot,
  rows,
  groupBy,
  density,
  selectedId,
  onSelect,
  stale,
}: {
  snapshot: SnapshotView;
  rows: DebtRow[];
  groupBy: ReceivableGroupBy;
  density: Density;
  selectedId: string | null;
  onSelect: (id: string) => void;
  stale: boolean;
}) {
  const t = useT();
  const locale = useLocale();
  const money = (c: number | null) => (
    <CurrencyText cents={c} locale={locale} />
  );
  const title = (key: string, label: string | null) => {
    if (label) return label;
    if (groupBy === "status") return t(BUCKET_KEY[key]);
    return t(groupBy === "group" ? "list.noGroup" : "list.noPerson");
  };
  return (
    <div className="grid gap-5">
      {groupReceivables(rows, groupBy).map((g) => (
        <section
          key={g.key || "all"}
          aria-label={groupBy ? title(g.key, g.label) : t("nav.receivables")}
          className="grid gap-2"
        >
          {groupBy && (
            <GroupHeader
              title={title(g.key, g.label)}
              count={g.rows.length}
              balance={money(sumKnown(g.rows.map((r) => r.debt.balanceCents)))}
              action={
                groupBy === "person" && g.key ? (
                  <CopySummaryAction
                    snapshot={snapshot}
                    personId={g.key}
                    stale={stale}
                  />
                ) : undefined
              }
            />
          )}
          <ul className="m-0 grid list-none gap-2 p-0">
            {g.rows.map((r) => {
              const due = nextDueInfo(r);
              return (
                <ListRow
                  key={r.debt.id}
                  title={r.debt.description ?? "—"}
                  subtitle={r.personName ?? t("list.noPerson")}
                  badges={<ReceivableBadges row={r} />}
                  amount={money(r.debt.balanceCents)}
                  density={density}
                  selected={selectedId === r.debt.id}
                  onSelect={() => onSelect(r.debt.id)}
                  extra={
                    <>
                      {due ? (
                        <DueInfo date={due.date} kind={due.kind} />
                      ) : (
                        debtBuckets(r.debt).includes("undated") && (
                          <DueInfo date={null} kind="none" />
                        )
                      )}
                      {r.group && (
                        <span className="text-[var(--color-muted)]">
                          <strong>{r.group.name}</strong> · {t("rec.groupNote")}
                          : {money(r.group.balanceCents)}
                        </span>
                      )}
                      {r.debt.category && (
                        <span className="text-[var(--color-muted)]">
                          {r.debt.category}
                        </span>
                      )}
                    </>
                  }
                />
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
