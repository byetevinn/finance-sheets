import { useT } from "../i18n/locale-context";
import { APP_IS_CANDIDATE, APP_VERSION } from "../lib/app-version";

/**
 * Version compiled into this build (package.json), never the latest remote release. Reused wherever
 * the version is shown (sidebar footer, mobile "More"); #93 must reuse it instead of duplicating.
 */
export function AppVersion({ className = "" }: { className?: string }) {
  const t = useT();
  const text = `${t("version.label")} ${APP_VERSION}${
    APP_IS_CANDIDATE ? ` (${t("version.candidate")})` : ""
  }`;
  return (
    <p
      data-testid="app-version"
      className={`m-0 text-xs text-[var(--color-muted)] ${className}`}
    >
      {text}
    </p>
  );
}
