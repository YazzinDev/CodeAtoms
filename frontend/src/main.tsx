import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { CompilationWorkspace } from "./presentation/components/pages/CompilationWorkspace";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <CompilationWorkspace />
  </StrictMode>,
);
