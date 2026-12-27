import "./MappingStatus.css";

/** Describes the current draft in the command list and editor. */
export function MappingStatus({ hackText, approved }: { hackText?: string; approved: boolean }) {
  const status = !hackText?.trim() ? "Empty" : approved ? "Approved" : "Unapproved";
  return (
    <span className="mapping-workbench__status" data-status={status.toLowerCase()}>
      {status}
    </span>
  );
}
