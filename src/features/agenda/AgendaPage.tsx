import { SessionGate } from "../../shared/session/SessionGate";
import { AgendaView } from "./AgendaView";

export function AgendaPage() {
  return (
    <SessionGate module="agenda">
      {(snapshot) => <AgendaView snapshot={snapshot} />}
    </SessionGate>
  );
}
