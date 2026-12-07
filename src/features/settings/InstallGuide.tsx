import { useT } from "../../shared/i18n/locale-context";
import { Button } from "../../shared/ui/Button";
import { useInstallPrompt } from "./use-install-prompt";

/** Written guidance is always visible; the button only appears where the browser supports it. */
export function InstallGuide() {
  const t = useT();
  const { canInstall, install } = useInstallPrompt();
  return (
    <section aria-labelledby="install-title" className="grid gap-3">
      <h3 id="install-title" className="font-semibold">
        {t("pwa.installTitle")}
      </h3>
      <ul className="m-0 grid list-disc gap-2 pl-5 text-sm">
        <li>{t("pwa.installAndroid")}</li>
        <li>{t("pwa.installIos")}</li>
        <li>{t("pwa.installDesktop")}</li>
      </ul>
      <p className="m-0 text-xs text-[var(--color-muted)]">
        {t("pwa.installPrivacy")}
      </p>
      {canInstall && (
        <div>
          <Button onClick={() => void install()}>
            {t("pwa.installAction")}
          </Button>
        </div>
      )}
    </section>
  );
}
