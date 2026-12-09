import { useSession } from "../../shared/session/session-context";
import { SessionGate } from "../../shared/session/SessionGate";
import { ReceivablesView } from "./ReceivablesView";

export function ReceivablesPage() {
  // A failed refresh keeps the previous snapshot in memory; copying it could bill stale balances.
  const stale = useSession().syncStatus === "error";
  return (
    <SessionGate module="receivables">
      {(snapshot) => <ReceivablesView snapshot={snapshot} stale={stale} />}
    </SessionGate>
  );
}
