import { HashRouter, Route, Routes } from "react-router-dom";

export function App() {
  return (
    <HashRouter>
      <Routes>
        <Route
          path="/"
          element={
            <main>
              <h1>Finance Sheets</h1>
              <p>Aplicação em construção.</p>
            </main>
          }
        />
      </Routes>
    </HashRouter>
  );
}
