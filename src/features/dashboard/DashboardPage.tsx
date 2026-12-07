import { SessionGate } from "../../shared/session/SessionGate";
import { DashboardView } from "./DashboardView";

export function DashboardPage() {
  return (
    <SessionGate>
      {(snapshot) => <DashboardView snapshot={snapshot} />}
    </SessionGate>
  );
}
