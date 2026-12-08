import { useEffect } from "react";
import type { SessionController } from "../shared/session/session-controller";

/**
 * One controlled recovery on page load and, on return to the tab, a refresh request. The policy
 * (≥ 5 min, visible, online, backoff, in-flight deduplication) lives in the controller; no timers here.
 */
export function useSessionLifecycle(controller: SessionController): void {
  useEffect(() => {
    controller.bootstrap();
    const onReturn = () => {
      if (document.visibilityState !== "hidden")
        void controller.refresh("focus");
    };
    document.addEventListener("visibilitychange", onReturn);
    window.addEventListener("focus", onReturn);
    return () => {
      document.removeEventListener("visibilitychange", onReturn);
      window.removeEventListener("focus", onReturn);
    };
  }, [controller]);
}
