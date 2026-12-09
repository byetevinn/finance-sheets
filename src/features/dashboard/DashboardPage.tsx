import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { SECTION_PATHS } from "../../shared/lib/sections";
import { setSearchIntent } from "../search/search-intent";
import type { SearchTarget } from "../search/search-index";
import type { SnapshotView } from "../../shared/lib/snapshot-view";
import { useSessionController } from "../../shared/session/session-context";
import { SessionGate } from "../../shared/session/SessionGate";
import { DashboardView } from "./DashboardView";

function CommittedDashboard({ snapshot }: { snapshot: SnapshotView }) {
  const controller = useSessionController();
  useEffect(() => {
    controller.dashboardCommitted();
  }, [controller]);
  const navigate = useNavigate();
  // In-memory hand-off (same mechanism as the global search): filters never go to the URL.
  const drill = (target: SearchTarget) => {
    setSearchIntent(target);
    navigate(SECTION_PATHS[target.section]);
  };
  return <DashboardView snapshot={snapshot} onDrill={drill} />;
}

export function DashboardPage() {
  return (
    <SessionGate module="dashboard">
      {(snapshot) => <CommittedDashboard snapshot={snapshot} />}
    </SessionGate>
  );
}
