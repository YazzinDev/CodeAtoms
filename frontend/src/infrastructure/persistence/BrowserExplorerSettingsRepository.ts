import { z } from "zod";
import {
  CONTRAST_MODES,
  DEFAULT_EXPLORER_SETTINGS,
  FONT_SIZE_STEP,
  MAX_FONT_SIZE_PERCENT,
  MIN_FONT_SIZE_PERCENT,
} from "../../application/model/ExplorerSettings";
import type { ExplorerSettingsRepository } from "../../application/ports/ExplorerSettingsRepository";

const settingsKey = "codeatoms.explorerSettings";
const settingsSchema = z.object({
  fontSizePercent: z
    .number()
    .min(MIN_FONT_SIZE_PERCENT)
    .max(MAX_FONT_SIZE_PERCENT)
    .multipleOf(FONT_SIZE_STEP),
  contrast: z.enum(CONTRAST_MODES),
  autoScroll: z.boolean(),
});

/** Reads the small settings record synchronously so the first frame uses the saved values. */
export const browserExplorerSettingsRepository: ExplorerSettingsRepository = {
  load() {
    try {
      const stored = localStorage.getItem(settingsKey);
      return stored === null ? DEFAULT_EXPLORER_SETTINGS : settingsSchema.parse(JSON.parse(stored));
    } catch {
      return DEFAULT_EXPLORER_SETTINGS;
    }
  },
  save(settings) {
    try {
      localStorage.setItem(settingsKey, JSON.stringify(settings));
    } catch {
      // Settings stay usable for this session when the browser blocks storage.
    }
  },
};
