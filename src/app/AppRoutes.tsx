import { Route, Routes } from "react-router-dom";
import { AgendaPage } from "../features/agenda/AgendaPage";
import { DashboardPage } from "../features/dashboard/DashboardPage";
import { EventsPage } from "../features/events/EventsPage";
import { PeoplePage } from "../features/people/PeoplePage";
import { PayablesPage } from "../features/payables/PayablesPage";
import { ReceivablesPage } from "../features/receivables/ReceivablesPage";
import { ShortcutsPage } from "../features/shortcuts/ShortcutsPage";
import { SettingsPage } from "../features/settings/SettingsPage";
import { SECTION_PATHS } from "../shared/lib/sections";

export function AppRoutes() {
  return (
    <Routes>
      <Route path={SECTION_PATHS.dashboard} element={<DashboardPage />} />
      <Route path={SECTION_PATHS.receivables} element={<ReceivablesPage />} />
      <Route path={SECTION_PATHS.payables} element={<PayablesPage />} />
      <Route path={SECTION_PATHS.people} element={<PeoplePage />} />
      <Route path={SECTION_PATHS.agenda} element={<AgendaPage />} />
      <Route path={SECTION_PATHS.events} element={<EventsPage />} />
      <Route path={SECTION_PATHS.settings} element={<SettingsPage />} />
      <Route path={SECTION_PATHS.shortcuts} element={<ShortcutsPage />} />
      <Route path="*" element={<DashboardPage />} />
    </Routes>
  );
}
