import { useT } from "../../shared/i18n/locale-context";
import { AccountActions } from "../../shared/session/AccountActions";
import { AccountIdentityLine } from "../../shared/session/AccountMenu";
import { LoginPanel } from "../../shared/session/LoginPanel";
import {
  useSession,
  useSessionController,
} from "../../shared/session/session-context";
import { ManualConfig } from "./ManualConfig";

/**
 * Account and session: identity, switch/forget/sign out (the same controls and rules as the quick
 * menu, never a second implementation) and why a preference is not an authorization.
 */
export function AccountSection() {
  const t = useT();
  const controller = useSessionController();
  const session = useSession();
  const signedIn = ["authorizing", "loading", "ready"].includes(session.phase);
  return (
    <div className="grid max-w-xl gap-4">
      {controller.hasPublishedConfig ? (
        <>
          <p role="note" className="m-0 text-sm">
            {t("settings.published")}
          </p>
          {signedIn ? (
            <section aria-labelledby="account-title" className="grid gap-3">
              <h3 id="account-title" className="m-0 font-semibold">
                {t("settings.account")}
              </h3>
              <AccountIdentityLine />
              <AccountActions
                withIdentity={false}
                actions={["switch", "forget", "signOut"]}
              />
            </section>
          ) : (
            <LoginPanel />
          )}
        </>
      ) : (
        <>
          {controller.publicConfig.status === "invalid" && (
            <p role="alert" className="text-sm font-semibold">
              {t("config.invalid")}
            </p>
          )}
          <h3 className="m-0 font-semibold">{t("settings.advanced")}</h3>
          <ManualConfig />
        </>
      )}
      <details className="rounded-xl border border-[var(--color-border-subtle)] p-3 text-sm">
        <summary className="min-h-11 cursor-pointer font-semibold leading-[2.75rem]">
          {t("cfg.authVsPref.title")}
        </summary>
        <p className="m-0 pb-1">{t("cfg.authVsPref.body")}</p>
      </details>
    </div>
  );
}
