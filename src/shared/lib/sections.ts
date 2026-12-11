import type { Section } from "../ui/AppShell";

export const SECTION_PATHS: Record<Section, string> = {
  dashboard: "/",
  receivables: "/receivables",
  payables: "/payables",
  people: "/people",
  agenda: "/agenda",
  events: "/events",
  settings: "/settings",
  /** Reached from the account menu and Settings; it has no sidebar item. */
  shortcuts: "/shortcuts",
};

export function sectionFromPath(pathname: string): Section {
  const entry = (Object.entries(SECTION_PATHS) as [Section, string][]).find(
    ([, path]) => path !== "/" && pathname.startsWith(path),
  );
  return entry ? entry[0] : "dashboard";
}
