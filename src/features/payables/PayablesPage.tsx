import { SessionGate } from "../../shared/session/SessionGate";
import { PayablesView } from "./PayablesView";

export function PayablesPage() {
  return (
    <SessionGate>
      {(snapshot) => <PayablesView snapshot={snapshot} />}
    </SessionGate>
  );
}
