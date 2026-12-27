/** Return to the visible file tab or the header when a focused control disappears. */
export function explorerFocusTarget(control: HTMLElement): HTMLElement | undefined {
  const explorer = control.closest("main");
  return (
    explorer?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]:not([hidden] *)') ??
    explorer?.querySelector<HTMLElement>(".compiler-explorer__header button:not(:disabled)") ??
    undefined
  );
}
