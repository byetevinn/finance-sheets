import { useT } from "../../shared/i18n/locale-context";
import { AppVersion } from "../../shared/ui/AppVersion";

/** Real build version and license; the read-only contract and what a published build never holds. */
export function AboutSection() {
  const t = useT();
  return (
    <section aria-labelledby="about-title" className="grid max-w-xl gap-2">
      <h3 id="about-title" className="m-0 font-semibold">
        {t("settings.about")}
      </h3>
      <AppVersion />
      <p className="m-0 text-sm">
        {t("settings.license")}: {t("settings.licenseName")}
      </p>
      <p className="m-0 text-sm">{t("cfg.about.readOnly")}</p>
      <p className="m-0 text-xs text-[var(--color-muted)]">
        {t("settings.readOnly")} {t("cfg.about.privacy")}
      </p>
      <p className="m-0 text-xs text-[var(--color-muted)]">
        {t("settings.privacy")}
      </p>
    </section>
  );
}
