import { useState } from "react";
import { useGoogleIdentity } from "../../app/gis-loader";
import { useT } from "../i18n/locale-context";
import { Button } from "../ui/Button";
import { RememberedAccount } from "./RememberedAccount";
import { useSession, useSessionController } from "./session-context";

/**
 * Direct Google sign-in for a build that ships the public configuration. The GIS script preloads on
 * render so `connect()` runs synchronously inside the click (keeps the popup gesture). Nothing is
 * requested from Sheets until the user authorizes. The remember choice is stored only after identity verification and a successful spreadsheet read.
 */
export function LoginPanel({ signedOut = false }: { signedOut?: boolean }) {
  const t = useT();
  const controller = useSessionController();
  const session = useSession();
  const gis = useGoogleIdentity(true);
  const remembered = session.account !== null;
  const [remember, setRemember] = useState<boolean | undefined>();
  const [switching, setSwitching] = useState(false);
  const continuing = remembered && !switching;
  const failed = session.recovery === "failed";
  const body =
    session.notice === "identityRequired"
      ? "notice.identityRequired"
      : session.notice === "accountMismatch"
        ? "notice.accountMismatch"
        : failed
          ? "login.recoveryFailed"
          : signedOut
            ? "session.signedOutBody"
            : "login.body";
  return (
    <div className="grid justify-items-center gap-4 text-center">
      <div>
        <h2 className="text-lg font-bold">
          {t(signedOut ? "session.signedOutTitle" : "login.title")}
        </h2>
        <p className="mt-1 text-sm text-[var(--color-muted)]">{t(body)}</p>
      </div>
      {!switching && <RememberedAccount />}
      {session.notice === "popupBlocked" && (
        <p
          role="note"
          className="m-0 max-w-lg text-sm text-[var(--color-muted)]"
        >
          {t("login.popupHelp")}{" "}
          {typeof window === "undefined" ? "" : window.location.origin}
        </p>
      )}
      <div className="grid w-full max-w-sm gap-3 text-left">
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-4 text-sm focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-indigo-600">
          <input
            type="checkbox"
            checked={remember ?? continuing}
            onChange={(e) => setRemember(e.target.checked)}
            className="mt-1 size-4 cursor-pointer accent-indigo-600"
          />
          <span>
            <span className="font-semibold">{t("login.remember")}</span>
            <span className="block text-xs text-[var(--color-muted)]">
              {t("login.rememberHelp")}
            </span>
          </span>
        </label>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {failed && continuing && (
          <Button
            variant="secondary"
            disabled={gis.status !== "ready"}
            onClick={() => void controller.connect({ recover: true })}
          >
            {t("login.retryRecovery")}
          </Button>
        )}
        <Button
          disabled={gis.status !== "ready"}
          onClick={() =>
            void (switching
              ? controller.switchAccount(remember === true)
              : controller.connect({ remember }))
          }
        >
          {t(continuing ? "login.continue" : "session.connect")}
        </Button>
        {continuing && (
          <>
            <Button
              variant="secondary"
              disabled={gis.status !== "ready"}
              onClick={() => {
                setRemember(undefined);
                setSwitching(true);
              }}
            >
              {t("login.otherAccount")}
            </Button>
            <Button variant="ghost" onClick={() => controller.forgetAccount()}>
              {t("account.forget")}
            </Button>
          </>
        )}
      </div>
      <div role="status" className="min-h-5 text-sm">
        {gis.status === "loading" && <p className="m-0">{t("gis.loading")}</p>}
        {gis.status === "unavailable" && (
          <p className="m-0 font-semibold text-[var(--color-expense)]">
            {t("gis.unavailable")}{" "}
            <button type="button" className="underline" onClick={gis.retry}>
              {t("state.retry")}
            </button>
          </p>
        )}
      </div>
      <div className="grid gap-1 border-t border-[var(--color-border-subtle)] pt-4">
        <Button variant="ghost" onClick={() => controller.startDemo()}>
          {t("session.demo")}
        </Button>
        <p className="m-0 text-xs text-[var(--color-muted)]">
          {t("login.demoHint")}
        </p>
      </div>
    </div>
  );
}
