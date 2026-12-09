import { useLocale, useT } from "../../shared/i18n/locale-context";
import type { MessageKey } from "../../shared/i18n/messages";
import { usePrivacy } from "../../shared/privacy/privacy-context";
import { CurrencyText } from "../../shared/ui/CurrencyText";
import type { Direction, PersonRow, Side } from "./lib/people-model";

const DIRECTION_KEY: Record<Direction, MessageKey> = {
  receive: "people.dir.receive",
  pay: "people.dir.pay",
  even: "people.dir.even",
};

/** One side of the position: the amount, an explicit "unavailable", or the shared unknown mark. */
export function SideValue({ side }: { side: Side }) {
  const t = useT();
  const locale = useLocale();
  if (side.state === "unavailable")
    return (
      <span className="text-[var(--color-warning)]">
        {t("people.unavailable")}
      </span>
    );
  return <CurrencyText cents={side.cents} locale={locale} />;
}

/**
 * Direction of the informative net balance. While values are hidden the sign would leak the hidden
 * amounts, so it is neutral; an undetermined side is never presented as a direction.
 */
export function DirectionText({ row }: { row: PersonRow }) {
  const t = useT();
  const { hidden } = usePrivacy();
  if (hidden) return <>{t("people.dir.hidden")}</>;
  return (
    <>
      {t(row.direction ? DIRECTION_KEY[row.direction] : "people.dir.unknown")}
    </>
  );
}

/** The three bilateral values of a person, with the direction, in one reusable block. */
export function PositionValues({ row }: { row: PersonRow }) {
  const t = useT();
  const locale = useLocale();
  const cells: [string, React.ReactNode][] = [
    [t("dash.receivable"), <SideValue key="r" side={row.receivable} />],
    [t("dash.payable"), <SideValue key="p" side={row.payable} />],
    [
      t("people.netLabel"),
      <CurrencyText key="n" cents={row.netCents} locale={locale} />,
    ],
  ];
  return (
    <div className="grid gap-3">
      <dl className="detail-grid m-0 text-sm">
        {cells.map(([label, value]) => (
          <div key={label}>
            <dt className="text-[var(--color-muted)]">{label}</dt>
            <dd className="m-0 font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="m-0 text-sm font-semibold">
        <DirectionText row={row} />
      </p>
    </div>
  );
}
