import type { Section } from "../shared/ui/AppShell";

export const SECTION_PATHS: Record<Section, string> = {
  dashboard: "/",
  receivables: "/receivables",
  payables: "/payables",
  events: "/events",
  settings: "/settings",
};

export function sectionFromPath(pathname: string): Section {
  const entry = (Object.entries(SECTION_PATHS) as [Section, string][]).find(
    ([, path]) => path !== "/" && pathname.startsWith(path),
  );
  return entry ? entry[0] : "dashboard";
}
