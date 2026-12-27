import { useRef, type ChangeEvent } from "react";
import { DropdownItem } from "../atoms/DropdownItem";
import { FileInput } from "../atoms/FileInput";
import { SvgIcon } from "../atoms/SvgIcon";

interface FilePickerButtonProps {
  readonly label: string;
  readonly iconUrl: string;
  readonly appearance: "default" | "primary";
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
  iconUrl,
  appearance,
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
      <DropdownItem
        appearance={appearance}
        title={title}
        disabled={disabled}
        onClick={() => fileInputRef.current?.click()}
      >
        <SvgIcon iconUrl={iconUrl} size={14} />
        {label}
      </DropdownItem>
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
