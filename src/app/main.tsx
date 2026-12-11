import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../styles/index.css";
import { App } from "./App";
import { rootErrorHandlers } from "./caught-error";

const root = document.getElementById("root");
if (!root) throw new Error("Root element not found");
createRoot(root, rootErrorHandlers).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
