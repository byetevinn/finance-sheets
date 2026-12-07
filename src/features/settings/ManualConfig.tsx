import { useState, type FormEvent } from "react";
import type { MessageKey } from "../../shared/i18n/messages";
import { useT } from "../../shared/i18n/locale-context";
import {
  useSession,
  useSessionController,
} from "../../shared/session/session-context";
import { Button } from "../../shared/ui/Button";
import {
  extractSpreadsheetId,
  isClientId,
} from "../../shared/session/public-config";
import { useGoogleIdentity } from "../../app/gis-loader";

export const INPUT =
  "min-h-11 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm";

/** Optional technical configuration for forks/technical demos. Never shown for a published build. */
export function ManualConfig() {
  const t = useT();
  const controller = useSessionController();
  const session = useSession();
  // Runtime configuration only: values live in component state and the controller, never in storage.
  const [clientId, setClientId] = useState("");
  const [spreadsheetId, setSpreadsheetId] = useState("");
  const [saved, setSaved] = useState(false);
  const [invalid, setInvalid] = useState(false);
  // GIS must be loaded BEFORE the click so the popup keeps the user gesture.
  const gis = useGoogleIdentity(controller.privateAvailable);
  const canConnect =
    controller.privateAvailable &&
    saved &&
    gis.status === "ready" &&
    session.phase !== "authorizing" &&
    session.phase !== "loading";

  function save(e: FormEvent) {
    e.preventDefault();
    const id = extractSpreadsheetId(spreadsheetId);
    if (!isClientId(clientId.trim()) || !id) {
      setSaved(false);
      setInvalid(true);
      return;
    }
    setInvalid(false);
    controller.configure({ clientId, spreadsheetId: id });
    setSaved(controller.isConfigured);
  }

  return (
    <>
      {!controller.privateAvailable ? (
        <div className="grid gap-4">
          <p role="status" className="text-sm">
            {t("session.unavailable")}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={() => controller.startDemo()}>
              {t("session.demo")}
            </Button>
            {session.phase !== "idle" && (
              <Button
                type="button"
                variant="secondary"
                onClick={() => controller.signOut()}
              >
                {t("session.signOut")}
              </Button>
            )}
          </div>
        </div>
      ) : (
        <form onSubmit={save} className="grid gap-4" autoComplete="off">
          <label className="grid gap-1 text-sm font-medium">
            {t("settings.clientId")}
            <input
              className={INPUT}
              value={clientId}
              onChange={(e) => {
                setClientId(e.target.value);
                setSaved(false);
              }}
              spellCheck={false}
              autoComplete="off"
            />
          </label>
          <label className="grid gap-1 text-sm font-medium">
            {t("settings.spreadsheetId")}
            <input
              className={INPUT}
              value={spreadsheetId}
              onChange={(e) => {
                setSpreadsheetId(e.target.value);
                setSaved(false);
              }}
              spellCheck={false}
              autoComplete="off"
            />
          </label>
          <p className="text-xs text-[var(--color-muted)]">
            {t("settings.configHelp")}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="submit"
              variant="secondary"
              disabled={!clientId.trim() || !spreadsheetId.trim()}
            >
              {t("settings.save")}
            </Button>
            <Button
              type="button"
              disabled={!canConnect}
              onClick={() => void controller.connect()}
            >
              {t("session.connect")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => controller.startDemo()}
            >
              {t("session.demo")}
            </Button>
            {session.phase !== "idle" && (
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  controller.signOut();
                  setSaved(false);
                }}
              >
                {t("session.signOut")}
              </Button>
            )}
          </div>
          <div role="status" className="grid gap-1 text-sm">
            {saved && <p className="m-0">{t("settings.saved")}</p>}
            {invalid && (
              <p className="m-0 font-semibold text-[var(--color-expense)]">
                {t("settings.invalidSheet")}
              </p>
            )}
            {gis.status === "loading" && (
              <p className="m-0">{t("gis.loading")}</p>
            )}
            {gis.status === "unavailable" && (
              <p className="m-0 font-semibold text-[var(--color-expense)]">
                {t("gis.unavailable")}{" "}
                <button type="button" className="underline" onClick={gis.retry}>
                  {t("state.retry")}
                </button>
              </p>
            )}
            {session.phase !== "idle" && (
              <p className="m-0">
                {t(`session.status.${session.phase}` as MessageKey)}
              </p>
            )}
          </div>
        </form>
      )}
    </>
  );
}
