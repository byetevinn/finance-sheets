import { SessionGate } from "../../shared/session/SessionGate";
import { PayablesView } from "./PayablesView";

export function PayablesPage() {
  return (
    <SessionGate module="payables">
      {(snapshot) => <PayablesView snapshot={snapshot} />}
    </SessionGate>
  );
}
