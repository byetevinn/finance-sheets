import { useState } from "react";
import { useGoogleIdentity } from "../../app/gis-loader";
import { useT } from "../i18n/locale-context";
import { Button } from "../ui/Button";
import { RememberedAccount } from "./RememberedAccount";
import { normalizeHint } from "./account-preference";
import { useSession, useSessionController } from "./session-context";

/**
 * Direct Google sign-in for a build that ships the public configuration. The GIS script preloads on
 * render so `connect()` runs synchronously inside the click (keeps the popup gesture). Nothing is
 * requested from Sheets until the user authorizes. The remember choice and the optional e-mail hint
 * are only stored after a successful authorization and spreadsheet read.
 */
export function LoginPanel({ signedOut = false }: { signedOut?: boolean }) {
  const t = useT();
  const controller = useSessionController();
  const session = useSession();
  const gis = useGoogleIdentity(true);
  const remembered = session.account !== null;
  const [remember, setRemember] = useState(true);
  const [hint, setHint] = useState("");
  const hintInvalid = hint.trim() !== "" && normalizeHint(hint) === null;
  const failed = session.recovery === "failed";
  const body = failed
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
      <RememberedAccount />
      <div className="grid w-full max-w-sm gap-3 text-left">
        {!remembered && (
          <label className="grid gap-1 text-sm font-semibold">
            {t("login.hintLabel")}
            <input
              type="email"
              inputMode="email"
              autoComplete="email"
              value={hint}
              aria-invalid={hintInvalid}
              aria-describedby="login-hint-help"
              onChange={(e) => setHint(e.target.value)}
              className="min-h-11 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm font-normal"
            />
            <span
              id="login-hint-help"
              className={`text-xs font-normal ${hintInvalid ? "text-[var(--color-expense)]" : "text-[var(--color-muted)]"}`}
            >
              {hintInvalid ? t("login.hintInvalid") : t("login.hintHelp")}
            </span>
          </label>
        )}
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            className="mt-1 size-4"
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
        <Button
          disabled={gis.status !== "ready" || hintInvalid}
          onClick={() =>
            void controller.connect({
              remember,
              hint: remembered ? null : hint,
            })
          }
        >
          {t(remembered ? "login.continue" : "session.connect")}
        </Button>
        {remembered && (
          <>
            <Button
              variant="secondary"
              disabled={gis.status !== "ready"}
              onClick={() => void controller.switchAccount()}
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
      <div className="grid gap-1 border-t border-[var(--color-border)] pt-4">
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
