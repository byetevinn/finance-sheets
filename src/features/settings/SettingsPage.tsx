import { useState } from "react";
import { useLocation } from "react-router-dom";
import { useT } from "../../shared/i18n/locale-context";
import { SectionHeader } from "../../shared/ui/SectionHeader";
import { SectionTabs } from "../../shared/ui/SectionTabs";
import { AboutSection } from "./AboutSection";
import { AccountSection } from "./AccountSection";
import { AppearanceSection } from "./AppearanceSection";
import { InstallGuide } from "./InstallGuide";
import { IntegrationSection } from "./IntegrationSection";
import { PrivacySection } from "./PrivacySection";

const TABS = [
  "account",
  "appearance",
  "privacy",
  "integration",
  "install",
  "about",
] as const;
export type SettingsTab = (typeof TABS)[number];

/**
 * Settings hub (#93), reached from the account menu: six sections over the existing controls and
 * state (no second copy of any control). The open section is component memory only; a link from
 * the data-coverage notice opens the integration section.
 */
export function SettingsPage() {
  const t = useT();
  const state = useLocation().state as {
    focus?: string;
    tab?: string;
  } | null;
  const [tab, setTab] = useState<SettingsTab>(
    TABS.find((id) => id === state?.tab) ??
      (state?.focus === "health" ? "integration" : "account"),
  );
  return (
    <section className="grid gap-6">
      <SectionHeader
        title={t("nav.settings")}
        description={t("settings.privacy")}
      />
      <SectionTabs
        label={t("cfg.tabs")}
        tabs={TABS.map((id) => ({ id, label: t(`cfg.tab.${id}`) }))}
        active={tab}
        onChange={setTab}
      >
        {tab === "account" && <AccountSection />}
        {tab === "appearance" && <AppearanceSection />}
        {tab === "privacy" && <PrivacySection />}
        {tab === "integration" && <IntegrationSection />}
        {tab === "install" && <InstallGuide />}
        {tab === "about" && <AboutSection />}
      </SectionTabs>
    </section>
  );
}
