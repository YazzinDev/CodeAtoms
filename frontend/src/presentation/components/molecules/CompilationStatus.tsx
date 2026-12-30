import { Button } from "../atoms/Button";

interface CompilationStatusProps {
  readonly busyMessage: string | null;
  readonly onCancelCompilation: () => void;
}

/** Shows progress and a cancel action during compilation or example loading. */
export function CompilationStatus({ busyMessage, onCancelCompilation }: CompilationStatusProps) {
  // Idle projects need no progress message or cancellation action.
  if (!busyMessage) {
    return null;
  }
  return (
    <div className="compiler-explorer__compilation-status">
      <span role="status">{busyMessage}</span>
      <Button appearance="danger" onClick={onCancelCompilation}>
        Cancel
      </Button>
    </div>
  );
}
