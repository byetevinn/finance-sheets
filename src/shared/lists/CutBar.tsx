import type { ReactNode } from "react";
import { useT } from "../i18n/locale-context";
import { Button } from "../ui/Button";
import { X } from "../ui/icons";

/**
 * Initial, visible and removable cut handed over by a dashboard drill-down. Nothing here is persisted:
 * the cut lives in the page state that read the in-memory search intent.
 */
export function CutBar({
  chips,
  count,
  onClear,
}: {
  chips: ReactNode[];
  count: ReactNode;
  onClear: () => void;
}) {
  const t = useT();
  return (
    <div
      role="status"
      aria-label={t("cut.label")}
      className="fs-card flex flex-wrap items-center gap-2 p-3 text-sm"
    >
      {chips.map((c, i) => (
        <span
          key={i}
          className="inline-flex min-h-9 items-center rounded-full border px-3 font-medium"
        >
          {c}
        </span>
      ))}
      <span className="text-[var(--color-muted)]">{count}</span>
      <Button variant="ghost" onClick={onClear}>
        <X size={14} aria-hidden="true" /> {t("cut.remove")}
      </Button>
    </div>
  );
}
