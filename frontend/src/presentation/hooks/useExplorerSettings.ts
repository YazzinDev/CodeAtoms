import { createContext, useLayoutEffect, useState } from "react";
import {
  DEFAULT_EXPLORER_SETTINGS,
  type ExplorerSettings,
} from "../../application/model/ExplorerSettings";
import type { ExplorerSettingsRepository } from "../../application/ports/ExplorerSettingsRepository";

export const ExplorerSettingsContext = createContext(DEFAULT_EXPLORER_SETTINGS);

/** Standalone explorers keep their settings in memory. */
export function useExplorerSettings(repository?: ExplorerSettingsRepository) {
  const [settings, setSettings] = useState(() => repository?.load() ?? DEFAULT_EXPLORER_SETTINGS);

  useLayoutEffect(() => {
    // A nonvisual renderer has no system contrast preference.
    if (!window.matchMedia) {
      return;
    }
    // Forced colors take priority over the user's contrast choice.
    const forced = window.matchMedia("(forced-colors: active)");
    const more = window.matchMedia("(prefers-contrast: more)");
    const applyContrast = () => {
      const high =
        forced.matches ||
        settings.contrast === "High" ||
        (settings.contrast === "System" && more.matches);
      document.documentElement.toggleAttribute("data-high-contrast", high);
    };
    applyContrast();
    forced.addEventListener("change", applyContrast);
    more.addEventListener("change", applyContrast);
    return () => {
      forced.removeEventListener("change", applyContrast);
      more.removeEventListener("change", applyContrast);
      document.documentElement.removeAttribute("data-high-contrast");
    };
  }, [settings.contrast]);

  function updateSettings(next: ExplorerSettings) {
    setSettings(next);
    repository?.save(next);
  }
  return { settings, updateSettings };
}
