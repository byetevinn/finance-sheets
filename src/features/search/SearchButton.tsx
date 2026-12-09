import { useT } from "../../shared/i18n/locale-context";
import { Search } from "../../shared/ui/icons";
import { Tooltip } from "../../shared/ui/Tooltip";
import { ariaKeyShortcuts } from "../../shared/shortcuts/registry";

const isApple =
  typeof navigator !== "undefined" &&
  /Mac|iPhone|iPad/.test(navigator.platform);

/** Header trigger. Icon-only on small screens (accessible name kept); shortcut hint on wide ones. */
export function SearchButton({ onClick }: { onClick: () => void }) {
  const t = useT();
  return (
    <Tooltip text={t("search.open")}>
      <button
        type="button"
        aria-label={t("search.open")}
        aria-haspopup="dialog"
        aria-keyshortcuts={ariaKeyShortcuts("search.open")}
        onClick={onClick}
        className="fs-hover inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-2 text-sm font-semibold"
      >
        <Search size={18} aria-hidden="true" />
        <span className="hidden lg:inline">{t("search.open")}</span>
        <kbd
          aria-hidden="true"
          className="hidden rounded border border-[var(--color-border-subtle)] px-1.5 text-xs font-normal text-[var(--color-muted)] lg:inline"
        >
          {isApple ? "⌘K" : "Ctrl K"}
        </kbd>
      </button>
    </Tooltip>
  );
}
