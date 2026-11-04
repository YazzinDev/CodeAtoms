import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/jetbrains-mono/latin-400.css";
import "@fontsource/jetbrains-mono/latin-600.css";
import "@fontsource/jetbrains-mono/latin-400-italic.css";
import "./index.css";
import { CompilationWorkspace } from "./presentation/components/pages/CompilationWorkspace";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <CompilationWorkspace />
  </StrictMode>,
);
