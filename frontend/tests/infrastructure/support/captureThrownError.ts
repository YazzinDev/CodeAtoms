/** Runs the failing operation before assertions inspect its error. */
export function captureThrownError(operation: () => unknown): unknown {
  try {
    operation();
  } catch (error) {
    return error;
  }
  return undefined;
}
