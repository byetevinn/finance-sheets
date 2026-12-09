import { useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { useT } from "../../shared/i18n/locale-context";

export interface TabDef<K extends string> {
  id: K;
  label: string;
}

/**
 * Accessible tabs (WAI-ARIA): roving tabindex, Arrow/Home/End keys, only the active panel is
 * rendered. Controlled by the parent so the chosen section survives navigation and returns.
 */
export function PersonTabs<K extends string>({
  tabs,
  active,
  onChange,
  children,
}: {
  tabs: TabDef<K>[];
  active: K;
  onChange: (id: K) => void;
  children: ReactNode;
}) {
  const t = useT();
  const base = useId();
  const list = useRef<HTMLDivElement>(null);
  const move = (e: KeyboardEvent) => {
    const i = tabs.findIndex((x) => x.id === active);
    const next =
      e.key === "ArrowRight"
        ? (i + 1) % tabs.length
        : e.key === "ArrowLeft"
          ? (i - 1 + tabs.length) % tabs.length
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? tabs.length - 1
              : -1;
    if (next < 0) return;
    e.preventDefault();
    onChange(tabs[next].id);
    list.current?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus();
  };
  return (
    <div className="grid gap-4">
      <div
        ref={list}
        role="tablist"
        aria-label={t("people.tabs")}
        onKeyDown={move}
        className="flex gap-1 overflow-x-auto border-b border-[var(--color-border-subtle)]"
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            id={`${base}-t-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={active === tab.id}
            aria-controls={`${base}-p-${tab.id}`}
            tabIndex={active === tab.id ? 0 : -1}
            onClick={() => onChange(tab.id)}
            className={`min-h-11 shrink-0 cursor-pointer border-b-2 px-3 text-sm font-semibold ${
              active === tab.id
                ? "border-[var(--color-primary)] text-[var(--color-primary)]"
                : "fs-hover border-transparent text-[var(--color-muted)]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div
        id={`${base}-p-${active}`}
        role="tabpanel"
        aria-labelledby={`${base}-t-${active}`}
        tabIndex={0}
        className="min-w-0"
      >
        {children}
      </div>
    </div>
  );
}
