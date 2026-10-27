import type { ChangeEvent, Ref } from "react";

interface FileInputProps {
  readonly ref?: Ref<HTMLInputElement>;
  readonly label: string;
  readonly accept: string;
  readonly multiple?: boolean;
  readonly onFilesSelected: (selectedFiles: readonly File[]) => void;
}

/** Resetting after selection lets the user reopen the same file after changing it on disk. */
export function FileInput({ ref, label, accept, multiple, onFilesSelected }: FileInputProps) {
  function handleFilesSelected(fileEvent: ChangeEvent<HTMLInputElement>): void {
    const selectedFiles: File[] = Array.from(fileEvent.currentTarget.files ?? []);
    fileEvent.currentTarget.value = "";
    // Cancelling the picker leaves the displayed project and any pending request alone.
    if (selectedFiles.length === 0) {
      return;
    }
    onFilesSelected(selectedFiles);
  }
  return (
    <input
      ref={ref}
      type="file"
      hidden
      aria-label={label}
      accept={accept}
      multiple={multiple}
      onChange={handleFilesSelected}
    />
  );
}
