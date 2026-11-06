import type { ChangeEventHandler, Ref } from "react";

interface FileInputProps {
  readonly ref?: Ref<HTMLInputElement>;
  readonly label: string;
  readonly accept: string;
  readonly multiple?: boolean;
  readonly onChange: ChangeEventHandler<HTMLInputElement>;
}

/** Keeps the native file picker available to an associated button. */
export function FileInput({ ref, label, accept, multiple, onChange }: FileInputProps) {
  return (
    <input
      ref={ref}
      type="file"
      hidden
      aria-label={label}
      accept={accept}
      multiple={multiple}
      onChange={onChange}
    />
  );
}
