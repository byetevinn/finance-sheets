import { useEffect } from "react";
import type { SnapshotView } from "../../shared/lib/snapshot-view";
import { useSessionController } from "../../shared/session/session-context";
import { SessionGate } from "../../shared/session/SessionGate";
import { DashboardView } from "./DashboardView";

function CommittedDashboard({ snapshot }: { snapshot: SnapshotView }) {
  const controller = useSessionController();
  useEffect(() => {
    controller.dashboardCommitted();
  }, [controller]);
  return <DashboardView snapshot={snapshot} />;
}

export function DashboardPage() {
  return (
    <SessionGate module="dashboard">
      {(snapshot) => <CommittedDashboard snapshot={snapshot} />}
    </SessionGate>
  );
}
