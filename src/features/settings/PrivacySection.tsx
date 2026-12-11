import { useNavigate } from "react-router-dom";
import { useT } from "../../shared/i18n/locale-context";
import { SECTION_PATHS } from "../../shared/lib/sections";
import { PrivacyRows } from "../../shared/ui/PrivacyRows";
import { ChevronRight, Keyboard } from "../../shared/ui/icons";

/** The two independent privacy switches (shared with the quick menu) and the shortcuts page link. */
export function PrivacySection() {
  const t = useT();
  const navigate = useNavigate();
  return (
    <div className="grid max-w-xl gap-4">
      <p className="m-0 text-sm">{t("cfg.privacy.body")}</p>
      <PrivacyRows />
      <button
        type="button"
        className="fs-card fs-hover flex min-h-11 w-full cursor-pointer items-center gap-3 p-4 text-left"
        onClick={() =>
          navigate(SECTION_PATHS.shortcuts, {
            state: { from: SECTION_PATHS.settings },
          })
        }
      >
        <Keyboard size={20} aria-hidden="true" className="shrink-0" />
        <span className="grid min-w-0 flex-1 gap-1">
          <span className="font-semibold">{t("shortcuts.menu")}</span>
          <span className="text-sm text-[var(--color-muted)]">
            {t("cfg.privacy.shortcuts")}
          </span>
        </span>
        <ChevronRight size={20} aria-hidden="true" className="shrink-0" />
      </button>
    </div>
  );
}
