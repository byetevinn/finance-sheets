import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useT } from "../i18n/locale-context";
import { Check, ChevronDown, Search } from "./icons";
import {
  filterOptions,
  moveActive,
  type SelectOption,
} from "./searchable-select-logic";

export interface SearchableSelectProps {
  /** Id shared with the visible <label htmlFor>. */
  id: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  allLabel: string;
}

/**
 * Select with the search field INSIDE the opened list (no stacked input). Same control style/height as
 * the native selects around it. The query is local state, dropped on close, never persisted.
 */
export function SearchableSelect({
  id,
  value,
  onChange,
  options,
  allLabel,
}: SearchableSelectProps) {
  const t = useT();
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [up, setUp] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const rows: SelectOption[] = [
    ...(query.trim() ? [] : [{ value: "", label: allLabel }]),
    ...filterOptions(options, query),
  ];
  const current = Math.min(active, Math.max(0, rows.length - 1));
  const selected = options.find((o) => o.value === value);

  useLayoutEffect(() => {
    if (!open || !trigger.current) return;
    const box = trigger.current.getBoundingClientRect();
    const room =
      (window.visualViewport?.height ?? window.innerHeight) - box.bottom;
    setUp(room < 280 && box.top > room);
    input.current?.focus();
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) =>
      !root.current?.contains(e.target as Node) && close(false);
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open]);

  function close(restoreFocus: boolean) {
    setOpen(false);
    setQuery("");
    setActive(0);
    if (restoreFocus) trigger.current?.focus();
  }
  function choose(row: SelectOption | undefined) {
    if (!row) return;
    onChange(row.value);
    close(true);
  }
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close(true);
    } else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
      e.preventDefault();
      setActive(moveActive(current, rows.length, e.key));
    } else if (e.key === "Enter") {
      e.preventDefault();
      choose(rows[current]);
    } else if (e.key === "Tab") close(false);
  };
  const listId = `${uid}-list`;
  return (
    <div ref={root} className="relative">
      <button
        ref={trigger}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => (open ? close(false) : setOpen(true))}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && !open) {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className="fs-control flex w-full items-center justify-between gap-2 py-0 pl-2 pr-2 text-left text-sm font-normal"
      >
        <span className="min-w-0 truncate">{selected?.label ?? allLabel}</span>
        <ChevronDown size={16} aria-hidden="true" className="shrink-0" />
      </button>
      {open && (
        <div
          onKeyDown={onKeyDown}
          className={`absolute left-0 z-30 grid w-max min-w-full max-w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] shadow-[var(--shadow-pop)] ${up ? "bottom-full mb-1" : "top-full mt-1"}`}
        >
          <div className="border-b border-[var(--color-border-subtle)] p-2">
            <div className="fs-field-row flex items-center gap-2 px-2">
              <Search
                size={16}
                aria-hidden="true"
                className="shrink-0 text-[var(--color-muted)]"
              />
              <input
                ref={input}
                type="search"
                role="searchbox"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                aria-label={t("filter.search")}
                aria-controls={listId}
                aria-activedescendant={`${uid}-${current}`}
                placeholder={t("filter.search")}
                autoComplete="off"
                spellCheck={false}
                className="fs-bare min-h-10 min-w-0 flex-1 bg-transparent text-sm"
              />
            </div>
          </div>
          <ul
            id={listId}
            role="listbox"
            aria-label={t("filter.search")}
            className="m-0 grid max-h-[min(15rem,45dvh)] list-none gap-0.5 overflow-y-auto p-1"
          >
            {rows.map((r, i) => (
              <li
                key={r.value || "all"}
                id={`${uid}-${i}`}
                role="option"
                aria-selected={r.value === value}
                onPointerMove={() => setActive(i)}
                onClick={() => choose(r)}
                className={`flex min-h-10 cursor-pointer items-center gap-2 rounded-lg px-2 text-sm ${i === current ? "bg-[var(--color-surface-2)]" : ""} ${r.value === value ? "font-semibold text-[var(--color-primary)]" : ""}`}
              >
                <span className="min-w-0 flex-1 break-words">{r.label}</span>
                {r.value === value && (
                  <Check size={14} aria-hidden="true" className="shrink-0" />
                )}
              </li>
            ))}
          </ul>
          {query.trim() && rows.length === 0 && (
            <p
              role="status"
              className="m-0 px-3 pb-3 text-xs text-[var(--color-muted)]"
            >
              {t("filter.noOptions")}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
