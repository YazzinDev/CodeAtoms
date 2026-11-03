import { Button } from "../atoms/Button";

interface CompilationStatusProps {
  readonly busyMessage: string | null;
  readonly onCancelCompilation: () => void;
}

/** Shows progress and a cancellation action while compilation is running. */
export function CompilationStatus({ busyMessage, onCancelCompilation }: CompilationStatusProps) {
  // Idle projects need no progress message or cancellation action.
  if (!busyMessage) {
    return null;
  }
  return (
    <>
      <span role="status">{busyMessage}</span>
      <Button onClick={onCancelCompilation}>Cancel</Button>
    </>
  );
}
