import {
  createContext,
  useContext,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { SessionController } from "./session-controller";
import type { SessionState } from "./ports";

const Ctx = createContext<SessionController | null>(null);

export function SessionProvider({
  controller,
  children,
}: {
  controller: SessionController;
  children: ReactNode;
}) {
  return <Ctx.Provider value={controller}>{children}</Ctx.Provider>;
}

export function useSessionController(): SessionController {
  const c = useContext(Ctx);
  if (!c) throw new Error("SessionProvider ausente");
  return c;
}

export function useSession(): SessionState {
  const c = useSessionController();
  return useSyncExternalStore(c.subscribe, c.getState, c.getState);
}
