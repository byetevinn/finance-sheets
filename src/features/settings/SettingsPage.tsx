import { IntegrationDiagnostics } from "../../shared/ui/IntegrationDiagnostics";
import { useT } from "../../shared/i18n/locale-context";
import {
  useSession,
  useSessionController,
} from "../../shared/session/session-context";
import { AccountActions } from "../../shared/session/AccountActions";
import { LoginPanel } from "../../shared/session/LoginPanel";
import { AppVersion } from "../../shared/ui/AppVersion";
import { SectionHeader } from "../../shared/ui/SectionHeader";
import { InstallGuide } from "./InstallGuide";
import { ManualConfig } from "./ManualConfig";

export function SettingsPage() {
  const t = useT();
  const controller = useSessionController();
  const session = useSession();
  const signedIn = ["authorizing", "loading", "ready"].includes(session.phase);
  return (
    <section className="grid max-w-xl gap-6">
      <SectionHeader
        title={t("nav.settings")}
        description={t("settings.privacy")}
      />
      <p className="text-sm text-[var(--color-muted)]">
        {t("settings.readOnly")}
      </p>
      {controller.hasPublishedConfig ? (
        <div className="grid gap-4">
          <p role="note" className="text-sm">
            {t("settings.published")}
          </p>
          {signedIn ? (
            <section aria-labelledby="account-title" className="grid gap-3">
              <h3 id="account-title" className="font-semibold">
                {t("settings.account")}
              </h3>
              <AccountActions actions={["switch", "forget"]} />
              <p className="m-0 text-xs text-[var(--color-muted)]">
                {t("settings.accountInMenu")}
              </p>
            </section>
          ) : (
            <LoginPanel />
          )}
        </div>
      ) : (
        <>
          {controller.publicConfig.status === "invalid" && (
            <p role="alert" className="text-sm font-semibold">
              {t("config.invalid")}
            </p>
          )}
          <h3 className="font-semibold">{t("settings.advanced")}</h3>
          <ManualConfig />
        </>
      )}
      <IntegrationDiagnostics availability={session.snapshot?.availability} />
      <InstallGuide />
      <section aria-labelledby="about-title" className="grid gap-1">
        <h3 id="about-title" className="font-semibold">
          {t("settings.about")}
        </h3>
        <AppVersion />
        <p className="m-0 text-xs text-[var(--color-muted)]">
          {t("settings.license")}: {t("settings.licenseName")}
        </p>
      </section>
    </section>
  );
}
