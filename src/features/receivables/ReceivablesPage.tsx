import { SessionGate } from "../../shared/session/SessionGate";
import { ReceivablesView } from "./ReceivablesView";

export function ReceivablesPage() {
  return (
    <SessionGate module="receivables">
      {(snapshot) => <ReceivablesView snapshot={snapshot} />}
    </SessionGate>
  );
}
