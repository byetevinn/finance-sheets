import { HashRouter } from "react-router-dom";
import { AppLayout } from "./app-layout";

export function App() {
  return (
    <HashRouter>
      <AppLayout />
    </HashRouter>
  );
}
