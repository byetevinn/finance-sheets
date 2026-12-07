import type { ComponentType } from "react";
import { translate, type Locale, type MessageKey } from "../i18n/messages";
import { BrazilFlag, UsFlag } from "./flags";
import { Monitor, Moon, Sun, type IconProps } from "./icons";
import { Tooltip } from "./Tooltip";

export type Theme = "light" | "dark" | "system";

const THEMES: { id: Theme; key: MessageKey; Icon: ComponentType<IconProps> }[] =
  [
    { id: "light", key: "theme.light", Icon: Sun },
    { id: "dark", key: "theme.dark", Icon: Moon },
    { id: "system", key: "theme.system", Icon: Monitor },
  ];

const GROUP =
  "inline-flex rounded-lg border border-[var(--color-border)] p-0.5";
const ITEM =
  "inline-flex min-h-10 min-w-10 items-center whitespace-nowrap justify-center gap-1.5 rounded-md px-2 text-sm font-semibold";
const ON = "bg-[var(--color-primary)] text-[var(--color-on-primary)]";

export interface HeaderControlsProps {
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
}

/** Icon-only theme buttons carry aria-label; tooltips repeat the label but never replace it. */
export function HeaderControls(p: HeaderControlsProps) {
  const t = (k: MessageKey) => translate(p.locale, k);
  return (
    <>
      <div role="group" aria-label={t("theme.label")} className={GROUP}>
        {THEMES.map(({ id, key, Icon }) => (
          <Tooltip key={id} text={t(key)}>
            <button
              type="button"
              aria-label={t(key)}
              aria-pressed={p.theme === id}
              onClick={() => p.onThemeChange(id)}
              className={`${ITEM} ${p.theme === id ? ON : ""}`}
            >
              <Icon size={18} />
            </button>
          </Tooltip>
        ))}
      </div>
      <div role="group" aria-label={t("locale.label")} className={GROUP}>
        <button
          type="button"
          aria-pressed={p.locale === "pt-BR"}
          onClick={() => p.onLocaleChange("pt-BR")}
          className={`${ITEM} ${p.locale === "pt-BR" ? ON : ""}`}
        >
          <BrazilFlag size={14} />
          PT-BR
        </button>
        <button
          type="button"
          aria-pressed={p.locale === "en"}
          onClick={() => p.onLocaleChange("en")}
          className={`${ITEM} ${p.locale === "en" ? ON : ""}`}
        >
          <UsFlag size={14} />
          EN
        </button>
      </div>
    </>
  );
}
