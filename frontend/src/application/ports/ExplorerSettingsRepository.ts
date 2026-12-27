import type { ExplorerSettings } from "../model/ExplorerSettings";

/** Stores display preferences independently of the active project. */
export interface ExplorerSettingsRepository {
  load(): ExplorerSettings;
  save(settings: ExplorerSettings): void;
}
