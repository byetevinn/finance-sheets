import { useEffect, useRef } from "react";
import {
  usePersonalPrivacy,
  usePrivacy,
} from "../../shared/privacy/privacy-context";
import { useSession } from "../../shared/session/session-context";
import { clearSearchIntent } from "../search/search-intent";
import { clearPeopleReturn } from "./people-return";

/**
 * Scope of everything the people hub keeps in memory (query, opened person, hand-offs): session
 * mode/phase/identity plus both privacy modes. Any change makes the previous context incompatible,
 * so it is dropped instead of restored. Contains no personal text or ids, only flags.
 */
export function usePeopleScope(): string {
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

/**
 * Mounted once in the app layout (always alive while a page can be open): clears the Back return
 * point and the people search intent whenever the scope changes, so a later Back or navigation
 * never restores a person or query from another session or privacy mode.
 */
export function usePeopleHandoffGuard(): void {
  const scope = usePeopleScope();
  const last = useRef(scope);
  useEffect(() => {
    if (last.current === scope) return;
    last.current = scope;
    clearPeopleReturn();
    clearSearchIntent("people");
  }, [scope]);
}
