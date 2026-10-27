import { Button } from "../atoms/Button";
import { FilePickerButton } from "./FilePickerButton";

interface SourceFileActionsProps {
  readonly busyMessage: string | null;
  readonly onCompileJackFiles: (sourceFiles: readonly File[]) => Promise<void>;
  readonly onCancelCompilation: () => void;
}

/** Project opening and cancellation stay together wherever the header is composed. */
export function SourceFileActions({
  busyMessage,
  onCompileJackFiles,
  onCancelCompilation,
}: SourceFileActionsProps) {
  return (
    <>
      <FilePickerButton
        label="+ Open JACK files"
        inputLabel="Open JACK files"
        accept=".jack"
        multiple
        onFilesSelected={(sourceFiles) => void onCompileJackFiles(sourceFiles)}
      />
      {busyMessage && (
        <>
          <span role="status">{busyMessage}</span>
          <Button onClick={onCancelCompilation}>Cancel</Button>
        </>
      )}
    </>
  );
}
