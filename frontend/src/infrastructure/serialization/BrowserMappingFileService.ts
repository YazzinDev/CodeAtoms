import type { MappingFileService } from "../../application/ports/MappingFileService";
import type { MappingDrafts } from "../../application/model/MappingDraft";
import { parseMappingDrafts, serializeMappingDrafts } from "./VmHackMappingFile";

/** Downloads drafts as a JSON file that can be imported again. */
function downloadMappingDrafts(mappingDrafts: MappingDrafts): void {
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

export const mappingFileService: MappingFileService = {
  parse: parseMappingDrafts,
  download: downloadMappingDrafts,
};
