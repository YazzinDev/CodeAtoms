import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/jetbrains-mono/latin-400.css";
import "@fontsource/jetbrains-mono/latin-600.css";
import "@fontsource/jetbrains-mono/latin-400-italic.css";
import "./index.css";
import lightLogoUrl from "./presentation/assets/code-atoms-light.svg";
import { CompilationWorkspace } from "./presentation/components/pages/CompilationWorkspace";
import { preloadBrowserCompiler } from "./infrastructure/browser/BrowserCompilerClient";
import { browserExplorerSettingsRepository } from "./infrastructure/persistence/BrowserExplorerSettingsRepository";
import { IndexedDbWorkspaceRepository } from "./infrastructure/persistence/IndexedDbWorkspaceRepository";
import { compilerClient } from "./infrastructure/CompilationClient";
import { exampleRepository } from "./infrastructure/examples/compilationExamples";
import { mappingValidator } from "./infrastructure/VmHackMappingValidationClient";
import { mappingFileService } from "./infrastructure/serialization/BrowserMappingFileService";
import { IndexedDbMappingDraftRepository } from "./infrastructure/persistence/IndexedDbMappingDraftRepository";

const favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')!;
const defaultLogoUrl = favicon.href;
const darkMode = window.matchMedia("(prefers-color-scheme: dark)");

/** Keeps the tab icon legible when the browser switches its color scheme. */
function updateFavicon(): void {
  favicon.href = darkMode.matches ? lightLogoUrl : defaultLogoUrl;
}

updateFavicon();
darkMode.addEventListener("change", updateFavicon);

const mappingDraftRepository = new IndexedDbMappingDraftRepository();
const workspaceRepository = new IndexedDbWorkspaceRepository();

// Start Java while the explorer renders so the first compilation can reuse it.
if (import.meta.env.MODE === "browser") {
  preloadBrowserCompiler();
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <CompilationWorkspace
      repository={workspaceRepository}
      settingsRepository={browserExplorerSettingsRepository}
      compiler={compilerClient}
      exampleRepository={exampleRepository}
      mappingValidator={mappingValidator}
      mappingFileService={mappingFileService}
      mappingDraftRepository={mappingDraftRepository}
    />
  </StrictMode>,
);
