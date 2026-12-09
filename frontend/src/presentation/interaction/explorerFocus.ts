/** The active file tab or header stays available when a focused control disappears. */
export function explorerFocusTarget(control: HTMLElement): HTMLElement | undefined {
  const explorer = control.closest("main");
  return (
    explorer?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]') ??
    explorer?.querySelector<HTMLElement>(".compiler-explorer__header button:not(:disabled)") ??
    undefined
  );
}
