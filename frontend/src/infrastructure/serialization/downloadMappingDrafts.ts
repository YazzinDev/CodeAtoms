import { serializeMappingDrafts, type MappingDrafts } from "./VmHackMappingFile";

/** Downloads drafts as a JSON file that can be imported again. */
export function downloadMappingDrafts(mappingDrafts: MappingDrafts): void {
  const fileUrl = URL.createObjectURL(
    new Blob([serializeMappingDrafts(mappingDrafts)], { type: "application/json" }),
  );
  const downloadLink = document.createElement("a");
  downloadLink.href = fileUrl;
  downloadLink.download = "vm-hack-mappings.json";
  downloadLink.click();

  // Let the browser start the download before releasing the temporary URL.
  setTimeout(() => URL.revokeObjectURL(fileUrl), 0);
}
