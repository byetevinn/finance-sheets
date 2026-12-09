import type { ReactNode } from "react";
import { useT } from "../i18n/locale-context";

/** Group title with item count and an informational balance; never a source of totals. */
export function GroupHeader({
  title,
  count,
  balance,
  action,
}: {
  title: string;
  count: number;
  balance: ReactNode;
  action?: ReactNode;
}) {
  const t = useT();
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h4 className="text-sm font-semibold">
        {title}{" "}
        <span className="font-normal text-[var(--color-muted)]">
          · {count} {t("list.count")} · {balance}
        </span>
      </h4>
      {action}
    </div>
  );
}
