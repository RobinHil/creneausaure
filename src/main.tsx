import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import snapshot from "virtual:snapshot";
import "./index.css";
import App from "./App.tsx";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App snapshot={snapshot} now={new Date()} />
  </StrictMode>,
);
