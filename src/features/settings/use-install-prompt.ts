import { useEffect, useState } from "react";

interface InstallEvent extends Event {
  prompt(): Promise<void>;
}

/** Chromium-only `beforeinstallprompt`; other browsers rely on the written guidance. */
export function useInstallPrompt() {
  const [event, setEvent] = useState<InstallEvent | null>(null);
  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvent(e as InstallEvent);
    };
    const onInstalled = () => setEvent(null);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
  return {
    canInstall: event !== null,
    install: async () => {
      await event?.prompt();
      setEvent(null);
    },
  };
}
