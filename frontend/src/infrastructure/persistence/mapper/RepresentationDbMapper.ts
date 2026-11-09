import type { Representation } from "../../../domain/model/representation/Representation";
import type { RepresentationDbDto } from "../dto/RepresentationDbDto";
import { FragmentDbMapper } from "./FragmentDbMapper";
import { RepresentationContentDbMapper } from "./RepresentationContentDbMapper";

/** Maps representation metadata, content and fragments between domain objects and database records. */
export const RepresentationDbMapper = {
  toDomain(storedRepresentation: RepresentationDbDto): Representation {
    return {
      id: storedRepresentation.id,
      ...(storedRepresentation.sourceFile !== undefined
        ? { sourceFile: storedRepresentation.sourceFile }
        : {}),
      stage: storedRepresentation.stage,
      ...(storedRepresentation.displayName !== undefined
        ? { displayName: storedRepresentation.displayName }
        : {}),
      sequenceNumber: storedRepresentation.sequenceNumber,
      content: RepresentationContentDbMapper.toDomain(storedRepresentation.content),
      fragments: storedRepresentation.fragments.map((fragment) =>
        FragmentDbMapper.toDomain(fragment),
      ),
    };
  },

  toDto(representation: Representation): RepresentationDbDto {
    return {
      id: representation.id,
      ...(representation.sourceFile !== undefined ? { sourceFile: representation.sourceFile } : {}),
      stage: representation.stage,
      ...(representation.displayName !== undefined
        ? { displayName: representation.displayName }
        : {}),
      sequenceNumber: representation.sequenceNumber,
      content: RepresentationContentDbMapper.toDto(representation.content),
      fragments: representation.fragments.map((fragment) => FragmentDbMapper.toDto(fragment)),
    };
  },
};
