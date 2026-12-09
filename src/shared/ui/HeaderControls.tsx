import type { ComponentType } from "react";
import { translate, type Locale, type MessageKey } from "../i18n/messages";
import { BrazilFlag, UsFlag } from "./flags";
import { usePersonalPrivacy, usePrivacy } from "../privacy/privacy-context";
import {
  Check,
  Eye,
  EyeOff,
  Monitor,
  Moon,
  Sun,
  UserRound,
  UserRoundX,
  type IconProps,
} from "./icons";
import { Tooltip } from "./Tooltip";

export type Theme = "light" | "dark" | "system";

const THEMES: { id: Theme; key: MessageKey; Icon: ComponentType<IconProps> }[] =
  [
    { id: "light", key: "theme.light", Icon: Sun },
    { id: "dark", key: "theme.dark", Icon: Moon },
    { id: "system", key: "theme.system", Icon: Monitor },
  ];

export const GROUP =
  "inline-flex rounded-[var(--radius-md)] bg-[var(--color-surface-2)] p-0.5";
export const ITEM =
  "fs-hover inline-flex min-h-10 min-w-10 items-center whitespace-nowrap justify-center gap-1.5 rounded-lg px-2 text-sm font-semibold";
export const ON = "fs-selected shadow-[var(--shadow-card)]";

export interface HeaderControlsProps {
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
}

export function PrivacyControls({ locale }: { locale: Locale }) {
  const t = (k: MessageKey) => translate(locale, k);
  const { hidden, toggle } = usePrivacy();
  const action = t(hidden ? "privacy.show" : "privacy.hide");
  const PrivacyIcon = hidden ? EyeOff : Eye;
  const personal = usePersonalPrivacy();
  const personalAction = t(personal.hidden ? "personal.show" : "personal.hide");
  const PersonalIcon = personal.hidden ? UserRoundX : UserRound;
  const btn = `${ITEM} min-h-11 min-w-11 border border-[var(--color-border-subtle)] bg-[var(--color-surface)]`;
  return (
    <>
      <Tooltip text={personalAction}>
        <button
          type="button"
          aria-label={`${personalAction}. ${t(personal.hidden ? "personal.stateHidden" : "personal.stateVisible")}`}
          onClick={personal.toggle}
          className={`${btn} ${personal.hidden ? ON : ""}`}
        >
          <PersonalIcon size={18} />
        </button>
      </Tooltip>
      <Tooltip text={action}>
        <button
          type="button"
          aria-label={`${action}. ${t(hidden ? "privacy.stateHidden" : "privacy.stateVisible")}`}
          onClick={toggle}
          className={`${btn} ${hidden ? ON : ""}`}
        >
          <PrivacyIcon size={18} />
        </button>
      </Tooltip>
    </>
  );
}

/** Icon-only theme buttons carry aria-label; tooltips repeat the label but never replace it. */
export function ThemeControl(
  p: Pick<HeaderControlsProps, "theme" | "onThemeChange" | "locale">,
) {
  const t = (k: MessageKey) => translate(p.locale, k);
  return (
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
  );
}

export function LocaleControl(
  p: Pick<HeaderControlsProps, "locale" | "onLocaleChange">,
) {
  const t = (k: MessageKey) => translate(p.locale, k);
  return (
    <div role="group" aria-label={t("locale.label")} className={GROUP}>
      <button
        type="button"
        aria-pressed={p.locale === "pt-BR"}
        onClick={() => p.onLocaleChange("pt-BR")}
        className={`${ITEM} ${p.locale === "pt-BR" ? ON : ""}`}
      >
        <BrazilFlag size={14} />
        PT-BR
        {p.locale === "pt-BR" && <Check size={14} aria-hidden="true" />}
      </button>
      <button
        type="button"
        aria-pressed={p.locale === "en"}
        onClick={() => p.onLocaleChange("en")}
        className={`${ITEM} ${p.locale === "en" ? ON : ""}`}
      >
        <UsFlag size={14} />
        EN
        {p.locale === "en" && <Check size={14} aria-hidden="true" />}
      </button>
    </div>
  );
}

/** Full set (desktop header): privacy, theme, language. Mobile keeps theme/language under "More". */
export function HeaderControls(p: HeaderControlsProps) {
  return (
    <>
      <PrivacyControls locale={p.locale} />
      <ThemeControl {...p} />
      <LocaleControl {...p} />
    </>
  );
}
