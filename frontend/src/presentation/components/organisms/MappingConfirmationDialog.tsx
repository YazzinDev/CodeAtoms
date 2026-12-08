import { useState } from "react";
import exportIconUrl from "../../assets/icons/controls/export.svg";
import { Button } from "../atoms/Button";
import { SvgIcon } from "../atoms/SvgIcon";
import { DialogTemplate } from "../templates/DialogTemplate";

const mappingConfirmations = {
  replace: {
    title: "Replace mappings?",
    message:
      "This import may replace saved mappings. Export your mappings first if you want to keep a copy.",
    confirmLabel: "Yes, replace",
    storageErrorMessage: "Mappings could not be replaced in this browser.",
  },
  delete: {
    title: "Delete mappings?",
    message:
      "All saved mapping drafts will be removed from this browser. Export them first if you want to keep a copy.",
    confirmLabel: "Confirm delete",
    storageErrorMessage: "Mappings could not be deleted from this browser.",
  },
};

interface MappingConfirmationDialogProps {
  readonly operation: keyof typeof mappingConfirmations;
  readonly storageError: boolean;
  readonly onExportMappings: () => void;
  readonly onConfirm: () => Promise<void>;
  readonly onClose: () => void;
}

/** Offers a backup before replacing or deleting saved mapping drafts. */
export function MappingConfirmationDialog({
  operation,
  storageError,
  onExportMappings,
  onConfirm,
  onClose,
}: MappingConfirmationDialogProps) {
  const [saving, setSaving] = useState(false);
  async function confirm(): Promise<void> {
    setSaving(true);
    try {
      await onConfirm();
    } finally {
      setSaving(false);
    }
  }

  const confirmation = mappingConfirmations[operation];
  return (
    <DialogTemplate
      title={confirmation.title}
      onClose={() => {
        if (!saving) {
          onClose();
        }
      }}
      secondaryActions={
        <Button onClick={onExportMappings}>
          <SvgIcon iconUrl={exportIconUrl} size={14} /> Export mappings
        </Button>
      }
      actions={
        <>
          <Button disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          <Button appearance="danger" disabled={saving} onClick={confirm}>
            {confirmation.confirmLabel}
          </Button>
        </>
      }
    >
      <p>{confirmation.message}</p>
      {storageError && <p role="alert">{confirmation.storageErrorMessage}</p>}
    </DialogTemplate>
  );
}
