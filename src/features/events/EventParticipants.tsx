import { useLocale, useT } from "../../shared/i18n/locale-context";
import { CurrencyText } from "../../shared/ui/CurrencyText";
import { ResponsiveTable } from "../../shared/ui/ResponsiveTable";
import type { EventDetail } from "./lib/event-model";

export function EventParticipants({ detail }: { detail: EventDetail }) {
  const t = useT();
  const locale = useLocale();
  const money = (c: number | null, tone: "auto" | "neutral" = "neutral") => (
    <CurrencyText cents={c} locale={locale} tone={tone} />
  );
  return (
    <section aria-labelledby="ev-part" className="grid gap-2">
      <h3 id="ev-part" className="font-semibold">
        {t("ev.participants")} ({detail.participants.length})
      </h3>
      <ResponsiveTable
        caption={t("ev.participants")}
        rows={detail.participants}
        rowKey={(r) => r.participant.id}
        columns={[
          {
            key: "n",
            header: t("dash.col.person"),
            render: (r) => r.participant.name,
          },
          {
            key: "w",
            header: t("ev.weight"),
            align: "end",
            render: (r) => r.participant.weight,
          },
          {
            key: "a",
            header: t("ev.advanced"),
            align: "end",
            render: (r) => money(r.participant.advancedCents),
          },
          {
            key: "s",
            header: t("ev.share"),
            align: "end",
            render: (r) => money(r.participant.shareCents),
          },
          {
            key: "t",
            header: t("ev.transferred"),
            align: "end",
            render: (r) =>
              money(
                r.participant.transferredCents === null ||
                  r.participant.receivedCents === null
                  ? null
                  : r.participant.transferredCents -
                      r.participant.receivedCents,
              ),
          },
          {
            key: "b",
            header: t("rec.balance"),
            align: "end",
            render: (r) => (
              <span>
                {money(r.participant.balanceCents, "auto")}
                {r.diverges && (
                  <span className="ml-1 text-xs text-[var(--color-warning)]">
                    ({t("rec.diverges")}: {money(r.expectedBalanceCents)})
                  </span>
                )}
              </span>
            ),
          },
        ]}
      />
      <p className="text-sm text-[var(--color-muted)]">
        {t("ev.balanceSum")}: {money(detail.balanceSumCents)}{" "}
        {detail.reconciles
          ? "✓"
          : detail.partial && detail.balanceSumCents === null
            ? ""
            : `— ${t("ev.notZero")}`}
      </p>
    </section>
  );
}
