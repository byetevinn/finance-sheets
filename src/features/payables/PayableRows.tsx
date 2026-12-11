import { useLocale, useT } from "../../shared/i18n/locale-context";
import type { MessageKey } from "../../shared/i18n/messages";
import { sumKnown } from "../../shared/lib/snapshot-view";
import { GroupHeader } from "../../shared/lists/GroupHeader";
import type { Density } from "../../shared/lists/list-model";
import { ListRow, RowList } from "../../shared/lists/ListRow";
import { CurrencyText } from "../../shared/ui/CurrencyText";
import { DueInfo } from "../../shared/ui/DueInfo";
import { StatusBadge } from "../../shared/ui/StatusBadge";
import { groupPayables, type PayableGroupBy } from "./lib/payables-organize";
import type { PayableBucket, PayableRow } from "./lib/payables-model";

const BUCKET_KEY: Record<PayableBucket, MessageKey> = {
  late: "status.overdue",
  undated: "status.undated",
  open: "status.pending",
  paid: "status.paid",
  unknown: "status.unknown",
};
const BADGE = {
  late: "overdue",
  undated: "undated",
  open: "pending",
  paid: "paid",
  unknown: "undated",
} as const;

export function PayableRows({
  rows,
  groupBy,
  density,
  selectedId,
  onSelect,
  collapsed,
  onToggleGroup,
  partial = false,
}: {
  rows: PayableRow[];
  groupBy: PayableGroupBy;
  density: Density;
  selectedId: string | null;
  onSelect: (id: string) => void;
  collapsed: ReadonlySet<string>;
  onToggleGroup: (key: string) => void;
  /** Cobertura incompleta: totais por grupo ficam desconhecidos. */
  partial?: boolean;
}) {
  const t = useT();
  const locale = useLocale();
  const money = (c: number | null) => (
    <CurrencyText cents={c} locale={locale} />
  );
  const title = (key: string, label: string | null) => {
    if (label) return label;
    if (groupBy === "status") return t(BUCKET_KEY[key as PayableBucket]);
    if (groupBy === "origin")
      return t(key === "event" ? "list.origin.event" : "list.origin.direct");
    return t("list.noPerson");
  };
  return (
    <div className="grid gap-5">
      {groupPayables(rows, groupBy).map((g) => (
        <section
          key={g.key || "all"}
          aria-label={groupBy ? title(g.key, g.label) : t("nav.payables")}
          className="grid gap-2"
        >
          {groupBy && (
            <GroupHeader
              title={title(g.key, g.label)}
              count={g.rows.length}
              balance={money(
                partial
                  ? null
                  : sumKnown(g.rows.map((r) => r.payable.balanceCents)),
              )}
              collapsed={collapsed.has(g.key)}
              onToggle={() => onToggleGroup(g.key)}
            />
          )}
          {!(groupBy && collapsed.has(g.key)) && (
            <RowList density={density}>
              {g.rows.map((r) => (
                <ListRow
                  key={r.payable.id}
                  title={r.payable.description ?? "—"}
                  subtitle={r.creditorName ?? t("list.noPerson")}
                  badges={
                    <StatusBadge
                      status={BADGE[r.bucket]}
                      label={t(BUCKET_KEY[r.bucket])}
                    />
                  }
                  due={
                    <DueInfo
                      date={r.payable.dueDate}
                      kind={r.kind}
                      late={r.bucket === "late"}
                    />
                  }
                  amount={money(r.payable.balanceCents)}
                  density={density}
                  selected={selectedId === r.payable.id}
                  onSelect={() => onSelect(r.payable.id)}
                  extra={
                    <>
                      {r.payable.installmentNumber !== null && (
                        <span className="text-[var(--color-muted)]">
                          {t("rec.installments")} #{r.payable.installmentNumber}
                        </span>
                      )}
                      <span className="text-[var(--color-muted)]">
                        {t("pay.paid")}: {money(r.payable.paidCents)}
                      </span>
                    </>
                  }
                />
              ))}
            </RowList>
          )}
        </section>
      ))}
    </div>
  );
}
