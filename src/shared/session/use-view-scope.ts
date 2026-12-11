import { usePersonalPrivacy, usePrivacy } from "../privacy/privacy-context";
import { useSession } from "./session-context";

/**
 * Scope of everything a view keeps in memory beyond its own mount (query, opened record, Back
 * hand-offs): session phase/mode/identity plus both privacy modes. Any change makes the previous
 * context incompatible, so it is dropped instead of restored. Flags only: no personal text, no ids.
 */
export function useViewScope(): string {
  const session = useSession();
  const values = usePrivacy().hidden;
  const personal = usePersonalPrivacy().hidden;
  return [
    session.phase,
    session.mode ?? "-",
    session.identityEmail ?? "-",
    values ? "v1" : "v0",
    personal ? "p1" : "p0",
  ].join("|");
}
