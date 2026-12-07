import { useGoogleIdentity } from "../../app/gis-loader";
import { useT } from "../i18n/locale-context";
import { Button } from "../ui/Button";
import { useSessionController } from "./session-context";

/**
 * Direct Google sign-in for a build that ships the public configuration. The GIS script preloads on
 * render so `connect()` runs synchronously inside the click (keeps the popup gesture). Nothing is
 * requested from Sheets until the user authorizes.
 */
export function LoginPanel({ signedOut = false }: { signedOut?: boolean }) {
  const t = useT();
  const controller = useSessionController();
  const gis = useGoogleIdentity(true);
  return (
    <div className="grid justify-items-center gap-4 text-center">
      <div>
        <h2 className="text-lg font-bold">
          {t(signedOut ? "session.signedOutTitle" : "login.title")}
        </h2>
        <p className="mt-1 text-sm text-[var(--color-muted)]">
          {t(signedOut ? "session.signedOutBody" : "login.body")}
        </p>
      </div>
      <Button
        disabled={gis.status !== "ready"}
        onClick={() => void controller.connect()}
      >
        {t("session.connect")}
      </Button>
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
