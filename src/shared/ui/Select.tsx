import { useCallback, useEffect, useId, useRef, useState } from "react";
import { matches } from "../shortcuts/registry";
import { useT } from "../i18n/locale-context";
import { Check, ChevronDown, Search } from "./icons";
import {
  moveActive,
  SEARCHABLE_FROM,
  visibleRows,
  type SelectOption,
} from "./select-logic";
import { useFloating } from "./use-floating";

export interface SelectProps {
  /** Id shared with the visible <label htmlFor>. */
  id: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  /** Adds a leading "all" row with the empty value. */
  allLabel?: string;
  disabled?: boolean;
}

/**
 * The single select of the app (short and long lists alike). The list is a floating panel placed with
 * the shared popover infrastructure (flip, clamp, visual-viewport offsets, scroll/resize). Lists longer
 * than SEARCHABLE_FROM get a search row integrated into the panel's top edge; the query is local state,
 * dropped on close and never persisted.
 */
export function Select({
  id,
  value,
  onChange,
  options,
  allLabel,
  disabled = false,
}: SelectProps) {
  const t = useT();
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const pointer = useRef({ x: -1, y: -1 });
  const searchable = options.length > SEARCHABLE_FROM;
  const rows = visibleRows(options, searchable ? query : "", allLabel);
  const selectedIndex = rows.findIndex((r) => r.value === value);
  const current = Math.min(active, Math.max(0, rows.length - 1));
  const selected = options.find((o) => o.value === value);
  // Stable identity: useFloating re-measures (and re-renders) whenever its dismiss callback changes.
  const dismiss = useCallback(() => {
    setOpen(false);
    setQuery("");
  }, []);
  const floating = useFloating(open, trigger, panel, 352, dismiss, "start");

  function close(restoreFocus: boolean) {
    setOpen(false);
    setQuery("");
    if (restoreFocus) trigger.current?.focus();
  }
  function openList() {
    if (disabled) return;
    setActive(Math.max(0, selectedIndex));
    setOpen(true);
  }
  function choose(row: SelectOption | undefined) {
    if (!row) return;
    if (row.value !== value) onChange(row.value);
    close(true);
  }

  // Focus the search (long lists) or the listbox (short lists) when opened.
  useEffect(() => {
    if (open) (input.current ?? list.current)?.focus({ preventScroll: true });
  }, [open]);
  // Keep the active row in view while moving with the keyboard.
  useEffect(() => {
    if (open)
      document
        .getElementById(`${uid}-${current}`)
        ?.scrollIntoView?.({ block: "nearest" });
  }, [open, current, uid]);
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        !panel.current?.contains(target) &&
        !trigger.current?.contains(target)
      )
        close(false);
    };
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return;
    if (matches("list.close", e)) {
      e.preventDefault();
      e.stopPropagation();
      close(true);
    } else if (matches("list.move", e)) {
      e.preventDefault();
      setActive(moveActive(current, rows.length, e.key));
    } else if (matches("list.choose", e)) {
      e.preventDefault();
      choose(rows[current]);
    } else if (matches("list.leave", e)) close(false);
  };
  const listId = `${uid}-list`;
  const activeId = rows[current] ? `${uid}-${current}` : undefined;
  return (
    <div className="relative">
      <button
        ref={trigger}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        disabled={disabled}
        onClick={() => (open ? close(false) : openList())}
        onKeyDown={(e) => {
          if (matches("list.open", e) && !open) {
            e.preventDefault();
            openList();
          }
        }}
        className="fs-control fs-select-trigger flex w-full items-center justify-between gap-2 py-0 pl-3 pr-2 text-left text-sm font-normal"
      >
        <span className="min-w-0 truncate">
          {selected?.label ?? allLabel ?? ""}
        </span>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className={`shrink-0 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div
          ref={panel}
          onKeyDown={onKeyDown}
          style={{
            ...floating,
            minWidth: trigger.current?.offsetWidth,
            overflowY: "hidden",
            maxHeight:
              typeof floating.maxHeight === "number"
                ? `min(${floating.maxHeight}px, 20rem)`
                : undefined,
          }}
          className="fs-popover z-50 flex flex-col overflow-hidden"
        >
          {searchable && (
            <div className="fs-search-row flex shrink-0 items-center gap-2 px-3">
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
                aria-activedescendant={activeId}
                placeholder={t("filter.search")}
                autoComplete="off"
                spellCheck={false}
                className="fs-bare min-h-11 min-w-0 flex-1 bg-transparent text-sm"
              />
            </div>
          )}
          <ul
            ref={list}
            id={listId}
            role="listbox"
            tabIndex={-1}
            aria-label={t("filter.options")}
            aria-activedescendant={searchable ? undefined : activeId}
            className="m-0 grid min-h-0 flex-1 list-none gap-0.5 overflow-y-auto p-1 outline-none"
          >
            {rows.map((r, i) => (
              <li
                key={r.value || "all"}
                id={`${uid}-${i}`}
                role="option"
                aria-selected={r.value === value}
                data-active={i === current}
                onPointerMove={(e) => {
                  const moved =
                    e.clientX !== pointer.current.x ||
                    e.clientY !== pointer.current.y;
                  pointer.current = { x: e.clientX, y: e.clientY };
                  if (moved && i !== current) setActive(i);
                }}
                onClick={() => choose(r)}
                className="fs-option flex min-h-11 items-center gap-2 px-3 text-sm"
              >
                <span className="min-w-0 flex-1 break-words">{r.label}</span>
                {r.value === value && (
                  <Check size={14} aria-hidden="true" className="shrink-0" />
                )}
              </li>
            ))}
          </ul>
          {searchable && query.trim() && rows.length === 0 && (
            <p
              role="status"
              className="m-0 shrink-0 px-3 pb-3 text-xs text-[var(--color-muted)]"
            >
              {t("filter.noOptions")}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
