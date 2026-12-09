import { useEffect, useId, useMemo, useRef, useState } from "react";
import { matches } from "../../shared/shortcuts/registry";
import { useT } from "../../shared/i18n/locale-context";
import type { MessageKey } from "../../shared/i18n/messages";
import type { SnapshotView } from "../../shared/lib/snapshot-view";
import {
  ArrowUpRight,
  Plane,
  Search,
  AlertTriangle,
  Users,
  Wallet,
  X,
} from "../../shared/ui/icons";
import type { ComponentType } from "react";
import type { IconProps } from "../../shared/ui/icons";
import {
  buildSearchIndex,
  searchEntries,
  type SearchEntry,
  type SearchKind,
} from "./search-index";

const KIND: Record<
  SearchKind,
  { Icon: ComponentType<IconProps>; key: MessageKey; tone: string }
> = {
  person: { Icon: Users, key: "search.kind.person", tone: "--color-primary" },
  debt: { Icon: Wallet, key: "search.kind.debt", tone: "--color-income" },
  payable: {
    Icon: ArrowUpRight,
    key: "search.kind.payable",
    tone: "--color-expense",
  },
  event: { Icon: Plane, key: "search.kind.event", tone: "--color-info" },
};

const SECTION_KEY: Record<string, MessageKey> = {
  receivables: "nav.receivables",
  payables: "nav.payables",
  events: "nav.events",
};

export interface SearchDialogProps {
  /** Privacy-projected snapshot: the only data the search may read. */
  snapshot: SnapshotView;
  stale: boolean;
  onSelect: (entry: SearchEntry) => void;
  onClose: () => void;
}

/**
 * Local, in-memory search. The query lives only in this component's state (unmounted on close):
 * nothing is persisted, suggested, counted before typing or written to the URL.
 */
export function SearchDialog({
  snapshot,
  stale,
  onSelect,
  onClose,
}: SearchDialogProps) {
  const t = useT();
  const uid = useId();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const opener = useRef<Element | null>(null);
  const index = useMemo(() => buildSearchIndex(snapshot), [snapshot]);
  const results = useMemo(() => searchEntries(index, query), [index, query]);
  const current = Math.min(active, Math.max(0, results.length - 1));

  useEffect(() => {
    opener.current = document.activeElement;
    input.current?.focus();
    return () => {
      const target = opener.current;
      // Only return focus if nothing else (e.g. the opened page) took it meanwhile.
      if (
        target instanceof HTMLElement &&
        (document.activeElement === document.body ||
          document.activeElement === null)
      )
        target.focus();
    };
  }, []);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return;
    if (matches("search.close", e)) {
      e.preventDefault();
      onClose();
    } else if (
      e.key === "ArrowDown" &&
      matches("search.move", e) &&
      results.length
    ) {
      e.preventDefault();
      setActive((current + 1) % results.length);
    } else if (
      e.key === "ArrowUp" &&
      matches("search.move", e) &&
      results.length
    ) {
      e.preventDefault();
      setActive((current - 1 + results.length) % results.length);
    } else if (matches("search.choose", e) && results[current]) {
      e.preventDefault();
      onSelect(results[current]);
    } else if (matches("search.focus", e)) {
      // Exactly two focusable controls: swap between them to keep focus inside the modal.
      const next =
        document.activeElement === input.current
          ? closeBtn.current
          : input.current;
      e.preventDefault();
      next?.focus();
    }
  };

  const listId = `${uid}-list`;
  return (
    <div
      className="fixed inset-0 z-40 grid place-items-start bg-black/50 p-2 pt-[max(0.5rem,env(safe-area-inset-top))] sm:p-6 sm:pt-[12vh]"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("search.title")}
        onKeyDown={onKeyDown}
        className="mx-auto grid max-h-[calc(100dvh-1rem)] w-full max-w-lg grid-rows-[auto_auto_1fr] overflow-hidden rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] shadow-[var(--shadow-pop)]"
      >
        <div className="fs-search-row flex min-w-0 items-center gap-2 pl-4 pr-2">
          <Search
            size={18}
            aria-hidden="true"
            className="shrink-0 text-[var(--color-muted)]"
          />
          <input
            ref={input}
            role="combobox"
            aria-expanded={results.length > 0}
            aria-controls={listId}
            aria-activedescendant={
              results[current] ? `${uid}-${results[current].key}` : undefined
            }
            aria-label={t("search.label")}
            aria-autocomplete="list"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            value={query}
            placeholder={t("search.placeholder")}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            className="fs-bare min-h-14 min-w-0 flex-1 bg-transparent text-base"
          />
          <button
            ref={closeBtn}
            type="button"
            aria-label={t("search.close")}
            onClick={onClose}
            className="fs-hover grid size-9 shrink-0 place-items-center rounded-lg"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        {stale && (
          <p
            role="note"
            className="m-0 flex items-start gap-2 bg-[var(--tint-warning)] px-3 py-2 text-xs text-[var(--color-warning)]"
          >
            <AlertTriangle
              size={14}
              aria-hidden="true"
              className="mt-0.5 shrink-0"
            />
            {t("search.stale")}
          </p>
        )}
        <div className="min-h-0 overflow-y-auto p-2">
          {query.trim() === "" ? (
            <p className="m-0 p-3 text-sm text-[var(--color-muted)]">
              {t("search.hint")}
            </p>
          ) : results.length === 0 ? (
            <p
              role="status"
              className="m-0 p-3 text-sm text-[var(--color-muted)]"
            >
              {t("search.empty")}
            </p>
          ) : (
            <>
              <p role="status" className="sr-only">
                {results.length} {t("search.count")}
              </p>
              <ul
                id={listId}
                role="listbox"
                aria-label={t("search.results")}
                className="m-0 grid list-none gap-1 p-0"
              >
                {results.map((r, i) => {
                  const { Icon, key, tone } = KIND[r.kind];
                  return (
                    <li
                      key={r.key}
                      id={`${uid}-${r.key}`}
                      role="option"
                      aria-selected={i === current}
                      onPointerMove={() => setActive(i)}
                      onClick={() => onSelect(r)}
                      className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm ${i === current ? "fs-selected" : ""}`}
                    >
                      <Icon
                        size={18}
                        aria-hidden="true"
                        style={{ color: `var(${tone})` }}
                        className="shrink-0"
                      />
                      <span className="min-w-0 flex-1 break-words font-medium">
                        {r.label}
                      </span>
                      <span className="shrink-0 text-xs text-[var(--color-muted)]">
                        {t(key)} · {t(SECTION_KEY[r.target.section])}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
