import { useRef, type ChangeEvent } from "react";
import { Button } from "../atoms/Button";
import { FileInput } from "../atoms/FileInput";
import { SvgIcon } from "../atoms/SvgIcon";
import plusIconUrl from "../../assets/icons/controls/plus.svg";

interface FilePickerButtonProps {
  readonly label: string;
  readonly inputLabel: string;
  readonly title?: string;
  readonly accept: string;
  readonly multiple?: boolean;
  readonly disabled?: boolean;
  readonly onFilesSelected: (selectedFiles: readonly File[]) => void;
}

/** Opens the file picker and forwards the selected files for compilation. */
export function FilePickerButton({
  label,
  inputLabel,
  title,
  accept,
  multiple,
  disabled,
  onFilesSelected,
}: FilePickerButtonProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  /** Reports a file selection and resets the input so those files can be chosen again. */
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
    <>
      <Button
        appearance="primary"
        title={title}
        disabled={disabled}
        onClick={() => fileInputRef.current?.click()}
      >
        <SvgIcon iconUrl={plusIconUrl} size={14} />
        {label}
      </Button>
      <FileInput
        ref={fileInputRef}
        label={inputLabel}
        accept={accept}
        multiple={multiple}
        onChange={handleFilesSelected}
      />
    </>
  );
}
