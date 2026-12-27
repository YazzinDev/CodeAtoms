export const CONTRAST_MODES = ["System", "Standard", "High"] as const;
export const MIN_FONT_SIZE_PERCENT = 10;
export const MAX_FONT_SIZE_PERCENT = 300;
export const FONT_SIZE_STEP = 10;

export interface ExplorerSettings {
  readonly fontSizePercent: number;
  readonly contrast: (typeof CONTRAST_MODES)[number];
  readonly autoScroll: boolean;
}

export const DEFAULT_EXPLORER_SETTINGS: ExplorerSettings = {
  fontSizePercent: 100,
  contrast: "System",
  autoScroll: true,
};
