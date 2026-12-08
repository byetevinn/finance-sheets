import { IntegrationDiagnostics } from "../../shared/ui/IntegrationDiagnostics";
import { useT } from "../../shared/i18n/locale-context";
import {
  useSession,
  useSessionController,
} from "../../shared/session/session-context";
import { LoginPanel } from "../../shared/session/LoginPanel";
import { Button } from "../../shared/ui/Button";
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
            <div>
              <Button variant="secondary" onClick={() => controller.signOut()}>
                {t("session.signOut")}
              </Button>
            </div>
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
    </section>
  );
}
