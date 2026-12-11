import { useInRouterContext, useNavigate } from "react-router-dom";
import { useT } from "../../shared/i18n/locale-context";
import { SECTION_PATHS } from "../../shared/lib/sections";
import type { SnapshotView } from "../../shared/lib/snapshot-view";
import { Button } from "../../shared/ui/Button";
import { Plane } from "../../shared/ui/icons";
import { setSearchIntent } from "../search/search-intent";
import { originEventId } from "./lib/event-links";

function Link({ eventId }: { eventId: string }) {
  const t = useT();
  const navigate = useNavigate();
  return (
    <Button
      variant="secondary"
      className="justify-self-start"
      onClick={() => {
        setSearchIntent({ section: "events", eventId });
        navigate(SECTION_PATHS.events);
      }}
    >
      <Plane size={16} aria-hidden="true" />
      {t("evx.openEvent")}
    </Button>
  );
}

/**
 * Obligation → source event (#91). Renders only when the obligation really originates from an
 * existing event; the ID travels in memory (search intent), never in the URL.
 */
export function EventOriginLink({
  snapshot,
  debtId,
  payableId,
}: {
  snapshot: SnapshotView;
  debtId?: string;
  payableId?: string;
}) {
  const inRouter = useInRouterContext();
  const id = originEventId(
    snapshot,
    debtId ? { debtId } : { payableId: payableId ?? "" },
  );
  return inRouter && id ? <Link eventId={id} /> : null;
}
