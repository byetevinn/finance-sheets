import { useT } from "../../shared/i18n/locale-context";
import { Search } from "../../shared/ui/icons";
import { Tooltip } from "../../shared/ui/Tooltip";
import { ariaKeyShortcuts } from "../../shared/shortcuts/registry";

const isApple =
  typeof navigator !== "undefined" &&
  /Mac|iPhone|iPad/.test(navigator.platform);

/** Header trigger adapts to the width available beside the account and sync controls. */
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
        className="fs-hover inline-flex h-11 min-w-11 w-full items-center justify-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-3 text-sm font-semibold @min-[110px]:justify-start"
      >
        <Search size={18} aria-hidden="true" className="shrink-0" />
        <span className="hidden min-w-0 truncate @min-[110px]:inline">
          {t("search.open")}
        </span>
        <kbd
          aria-hidden="true"
          className="ml-auto hidden shrink-0 rounded border border-[var(--color-border-subtle)] px-1.5 text-xs font-normal text-[var(--color-muted)] @min-[180px]:inline"
        >
          {isApple ? "⌘K" : "Ctrl K"}
        </kbd>
      </button>
    </Tooltip>
  );
}
