import { useRef } from "react";
import { Button } from "../atoms/Button";
import { FileInput } from "../atoms/FileInput";

interface FilePickerButtonProps {
  readonly label: string;
  readonly inputLabel: string;
  readonly title?: string;
  readonly accept: string;
  readonly multiple?: boolean;
  readonly onFilesSelected: (selectedFiles: readonly File[]) => void;
}

/** Both file-opening actions share the same picker and input lifecycle. */
export function FilePickerButton({
  label,
  inputLabel,
  title,
  accept,
  multiple,
  onFilesSelected,
}: FilePickerButtonProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button title={title} onClick={() => fileInputRef.current?.click()}>
        {label}
      </Button>
      <FileInput
        ref={fileInputRef}
        label={inputLabel}
        accept={accept}
        multiple={multiple}
        onFilesSelected={onFilesSelected}
      />
    </>
  );
}
