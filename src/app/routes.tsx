import { Route, Routes } from "react-router-dom";
import { DashboardPreview } from "../features/dashboard/DashboardPreview";
import { EventsPage } from "../features/events/EventsPage";
import { PayablesPage } from "../features/payables/PayablesPage";
import { ReceivablesPage } from "../features/receivables/ReceivablesPage";
import { SettingsPage } from "../features/settings/SettingsPage";
import { useLocale } from "../shared/i18n/locale-context";
import { SECTION_PATHS } from "./sections";

export function AppRoutes() {
  const locale = useLocale();
  return (
    <Routes>
      <Route
        path={SECTION_PATHS.dashboard}
        element={<DashboardPreview locale={locale} />}
      />
      <Route path={SECTION_PATHS.receivables} element={<ReceivablesPage />} />
      <Route path={SECTION_PATHS.payables} element={<PayablesPage />} />
      <Route path={SECTION_PATHS.events} element={<EventsPage />} />
      <Route path={SECTION_PATHS.settings} element={<SettingsPage />} />
      <Route path="*" element={<DashboardPreview locale={locale} />} />
    </Routes>
  );
}
