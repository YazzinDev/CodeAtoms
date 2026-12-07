import type { MappingDrafts } from "../model/MappingDraft";

export interface MappingFileService {
  parse(fileText: string): MappingDrafts;
  download(drafts: MappingDrafts): void;
}
