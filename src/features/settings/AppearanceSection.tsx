import { useT } from "../../shared/i18n/locale-context";
import { usePreferencesControls } from "../../shared/lib/preferences-context";
import { LocaleControl, ThemeControl } from "../../shared/ui/HeaderControls";

/** Theme and language: the same controls and the same live state as the quick menu. */
export function AppearanceSection() {
  const t = useT();
  const prefs = usePreferencesControls();
  if (!prefs) return null;
  return (
    <div className="grid max-w-xl gap-4">
      <section className="grid gap-2">
        <h3 className="m-0 font-semibold">{t("account.appearance")}</h3>
        <div>
          <ThemeControl
            theme={prefs.theme}
            onThemeChange={prefs.onThemeChange}
            locale={prefs.locale}
          />
        </div>
      </section>
      <section className="grid gap-2">
        <h3 className="m-0 font-semibold">{t("account.language")}</h3>
        <div>
          <LocaleControl
            locale={prefs.locale}
            onLocaleChange={prefs.onLocaleChange}
          />
        </div>
      </section>
      <p className="m-0 text-xs text-[var(--color-muted)]">
        {t("cfg.appearance.note")}
      </p>
    </div>
  );
}
