import { useT } from "../../shared/i18n/locale-context";
import { SectionHeader } from "../../shared/ui/SectionHeader";

export function SettingsPage() {
  const t = useT();
  return (
    <section>
      <SectionHeader
        title={t("nav.settings")}
        description={t("settings.privacy")}
      />
      <p className="text-sm text-[var(--color-muted)]">
        {t("settings.readOnly")}
      </p>
    </section>
  );
}
