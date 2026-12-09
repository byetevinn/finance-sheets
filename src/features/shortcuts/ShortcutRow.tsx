import type { MessageKey } from "../../shared/i18n/messages";
import { comboTokens, type Platform } from "../../shared/shortcuts/platform";
import type { ShortcutDef } from "../../shared/shortcuts/registry";

/** Key caps for one chord; the text of the whole chord is also in aria-label for screen readers. */
function Chord({ tokens }: { tokens: string[] }) {
  return (
    <span
      className="inline-flex items-center gap-1"
      aria-label={tokens.join(" + ")}
    >
      {tokens.map((token, i) => (
        <kbd
          key={`${token}-${i}`}
          aria-hidden="true"
          className="min-w-7 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-2)] px-1.5 py-0.5 text-center text-xs font-semibold text-[var(--color-fg)] shadow-[inset_0_-1px_0_var(--color-border)]"
        >
          {token}
        </kbd>
      ))}
    </span>
  );
}

export function ShortcutRow({
  def,
  platform,
  t,
}: {
  def: ShortcutDef;
  platform: Platform;
  t: (key: MessageKey) => string;
}) {
  const chords = def.combos.map((c) => comboTokens(c, platform));
  return (
    <li className="fs-card flex flex-col gap-2 p-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
      <div className="grid min-w-0 gap-0.5">
        <p className="m-0 text-sm font-semibold">{t(def.name)}</p>
        <p className="m-0 text-xs text-[var(--color-muted)]">
          {t(def.description)}
        </p>
        <p className="m-0 text-xs font-medium text-[var(--color-muted)]">
          {def.scope === "global"
            ? t("shortcuts.global")
            : def.context
              ? t(def.context)
              : t("shortcuts.scopeLocal")}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 sm:max-w-[45%] sm:justify-end">
        {chords.map((tokens, i) => (
          <span key={i} className="inline-flex items-center gap-2">
            {i > 0 && (
              <span
                aria-hidden="true"
                className="text-xs text-[var(--color-muted)]"
              >
                /
              </span>
            )}
            <Chord tokens={tokens} />
          </span>
        ))}
      </div>
    </li>
  );
}
