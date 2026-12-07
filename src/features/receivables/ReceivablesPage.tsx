import { SessionGate } from "../../shared/session/SessionGate";
import { ReceivablesView } from "./ReceivablesView";

export function ReceivablesPage() {
  return (
    <SessionGate>
      {(snapshot) => <ReceivablesView snapshot={snapshot} />}
    </SessionGate>
  );
}
