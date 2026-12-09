import { useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { SECTION_PATHS } from "../../shared/lib/sections";
import { useT } from "../../shared/i18n/locale-context";
import type { MessageKey } from "../../shared/i18n/messages";
import { normalizeText } from "../../shared/lib/normalize-text";
import { detectPlatform } from "../../shared/shortcuts/platform";
import {
  CATEGORIES,
  SHORTCUTS,
  type ShortcutCategory,
  type ShortcutScope,
} from "../../shared/shortcuts/registry";
import {
  shortcutMatches,
  type SearchableShortcut,
} from "../../shared/shortcuts/search";
import { Button } from "../../shared/ui/Button";
import { ArrowLeft, Search } from "../../shared/ui/icons";
import { SectionHeader } from "../../shared/ui/SectionHeader";
import { SelectField } from "../../shared/ui/SelectField";
import { ShortcutRow } from "./ShortcutRow";

type Messages = (key: MessageKey) => string;

/**
 * Keyboard shortcuts center (#139): reads the shared registry, so it can only list shortcuts that have a
 * handler. The query and filters are local state, never persisted or written to the URL.
 */
export function ShortcutsPage() {
  const t = useT();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: unknown } | null)?.from;
  const backPath =
    typeof from === "string" &&
    from !== SECTION_PATHS.shortcuts &&
    Object.values(SECTION_PATHS).includes(from)
      ? from
      : SECTION_PATHS.settings;
  const platform = useMemo(() => detectPlatform(), []);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [scope, setScope] = useState("");
  const searchable = useMemo<SearchableShortcut[]>(
    () =>
      SHORTCUTS.map((def) => ({
        def,
        text: normalizeText(
          [
            t(def.name),
            t(def.description),
            t(`shortcut.cat.${def.category}` as MessageKey),
            t(
              def.scope === "global"
                ? "shortcuts.scopeGlobal"
                : "shortcuts.scopeLocal",
            ),
            def.context ? t(def.context) : "",
          ].join(" "),
        ),
      })),
    [t],
  );
  const shown = searchable.filter(
    ({ def }, i) =>
      (!category || def.category === category) &&
      (!scope || def.scope === scope) &&
      shortcutMatches(searchable[i], query),
  );
  const filtering = query.trim() !== "" || category !== "" || scope !== "";
  const clear = () => {
    setQuery("");
    setCategory("");
    setScope("");
  };
  const groups = CATEGORIES.map((cat) => ({
    cat,
    items: shown.filter(({ def }) => def.category === cat),
  })).filter((g) => g.items.length);
  return (
    <section className="grid w-full min-w-0 gap-5">
      <SectionHeader
        title={t("shortcuts.title")}
        description={t("shortcuts.intro")}
        actions={
          <Button
            variant="ghost"
            onClick={() => navigate(backPath)}
            aria-label={t("shortcuts.back")}
          >
            <ArrowLeft size={18} aria-hidden="true" />
            {t("shortcuts.back")}
          </Button>
        }
      />
      <p className="m-0 text-sm text-[var(--color-muted)]">
        {t(
          platform === "mac"
            ? "shortcuts.platform.mac"
            : "shortcuts.platform.other",
        )}
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid min-w-0 flex-1 gap-1 text-sm font-medium text-[var(--color-muted)] basis-64">
          {t("shortcuts.search")}
          <span className="fs-control flex items-center gap-2 px-3 focus-within:border-[var(--color-primary)]">
            <Search size={16} aria-hidden="true" className="shrink-0" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("shortcuts.searchPlaceholder")}
              autoComplete="off"
              spellCheck={false}
              className="fs-bare min-h-10 min-w-0 flex-1 bg-transparent text-sm font-normal text-[var(--color-fg)]"
            />
          </span>
        </label>
        <SelectField
          label={t("shortcuts.category")}
          allLabel={t("shortcuts.allCategories")}
          value={category}
          onChange={setCategory}
          options={CATEGORIES.map((c: ShortcutCategory) => ({
            value: c,
            label: t(`shortcut.cat.${c}` as MessageKey),
          }))}
        />
        <SelectField
          label={t("shortcuts.scope")}
          allLabel={t("shortcuts.all")}
          value={scope}
          onChange={setScope}
          options={(["global", "local"] as ShortcutScope[]).map((s) => ({
            value: s,
            label: t(
              s === "global" ? "shortcuts.scopeGlobal" : "shortcuts.scopeLocal",
            ),
          }))}
        />
      </div>
      <p role="status" className="sr-only">
        {shown.length} {t("shortcuts.count")}
      </p>
      {groups.length === 0 ? (
        <div className="fs-card grid justify-items-start gap-3 p-4">
          <p className="m-0 text-sm">{t("shortcuts.empty")}</p>
          {filtering && (
            <Button variant="secondary" onClick={clear}>
              {t("shortcuts.clear")}
            </Button>
          )}
        </div>
      ) : (
        <div className="grid min-w-0 items-start gap-5 xl:grid-cols-2 2xl:grid-cols-3">
          {groups.map(({ cat, items }) => (
            <section
              key={cat}
              aria-labelledby={`sc-${cat}`}
              className="grid gap-2"
            >
              <h3 id={`sc-${cat}`} className="m-0 text-sm font-semibold">
                {t(`shortcut.cat.${cat}` as MessageKey)}
              </h3>
              <ul className="m-0 grid list-none gap-2 p-0">
                {items.map(({ def }) => (
                  <ShortcutRow
                    key={def.id}
                    def={def}
                    platform={platform}
                    t={t as Messages}
                  />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
      <p className="m-0 text-xs text-[var(--color-muted)]">
        {t("shortcuts.note")}
      </p>
    </section>
  );
}
