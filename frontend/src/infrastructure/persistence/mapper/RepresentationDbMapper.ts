import type { Representation } from "../../../domain/model/representation/Representation";
import type { RepresentationDbDto } from "../dto/RepresentationDbDto";
import { FragmentDbMapper } from "./FragmentDbMapper";
import { RepresentationContentDbMapper } from "./RepresentationContentDbMapper";

/** Maps representation metadata, content and fragments between domain objects and database records. */
export const RepresentationDbMapper = {
  toDomain(storedRepresentation: RepresentationDbDto): Representation {
    return {
      id: storedRepresentation.id,
      sources: [...storedRepresentation.sources],
      displayName: storedRepresentation.displayName,
      content: RepresentationContentDbMapper.toDomain(storedRepresentation.content),
      fragments: storedRepresentation.fragments.map((fragment) =>
        FragmentDbMapper.toDomain(fragment),
      ),
    };
  },

  toDbDto(representation: Representation): RepresentationDbDto {
    return {
      id: representation.id,
      sources: [...representation.sources],
      displayName: representation.displayName,
      content: RepresentationContentDbMapper.toDbDto(representation.content),
      fragments: representation.fragments.map((fragment) => FragmentDbMapper.toDbDto(fragment)),
    };
  },
};
