import { useNavigate } from "react-router-dom";
import { useT } from "../../shared/i18n/locale-context";
import { SECTION_PATHS } from "../../shared/lib/sections";
import { Button } from "../../shared/ui/Button";
import { Copy } from "../../shared/ui/icons";
import { setSearchIntent } from "./search-intent";

/**
 * Contextual access to the bilateral summary from Receivables/Payables: an in-memory hand-off that
 * opens the People hub on this person with the share dialog (ids never reach the URL). The summary
 * is built only there, so the generator, its privacy blocks and its coverage rules stay single.
 */
export function BilateralShortcut({ personId }: { personId: string }) {
  const t = useT();
  const navigate = useNavigate();
  return (
    <Button
      variant="secondary"
      onClick={() => {
        setSearchIntent({ section: "people", personId, dialog: "bilateral" });
        navigate(SECTION_PATHS.people);
      }}
    >
      <Copy size={16} aria-hidden="true" />
      {t("pcopy.bilateralShortcut")}
    </Button>
  );
}
