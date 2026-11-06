import { vi } from "vitest";

/** Lets tests report size changes manually because jsdom has no ResizeObserver. */
export function stubResizeObserver(): () => void {
  const resizeCallbacks = new Set<() => void>();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      private readonly notifyResize: () => void;
      constructor(resizeObserverCallback: ResizeObserverCallback) {
        this.notifyResize = () => resizeObserverCallback([], this as unknown as ResizeObserver);
        resizeCallbacks.add(this.notifyResize);
      }
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {
        resizeCallbacks.delete(this.notifyResize);
      }
    },
  );
  return () => resizeCallbacks.forEach((notifyResize) => notifyResize());
}
