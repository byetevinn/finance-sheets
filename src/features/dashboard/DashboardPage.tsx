import { SessionGate } from "../../shared/session/SessionGate";
import { DashboardView } from "./DashboardView";

export function DashboardPage() {
  return (
    <SessionGate module="dashboard">
      {(snapshot) => <DashboardView snapshot={snapshot} />}
    </SessionGate>
  );
}
