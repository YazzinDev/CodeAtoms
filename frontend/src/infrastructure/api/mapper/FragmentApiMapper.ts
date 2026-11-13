import type { Fragment } from "../../../domain/model/fragment/Fragment";
import type { FragmentApiDto } from "../dto/FragmentApiDto";

/**
 * Bidirectional mapper translating between Fragment domain model and FragmentApiDto wire format.
 */
export const FragmentApiMapper = {
  toDomain(dto: FragmentApiDto): Fragment {
    return {
      id: dto.id,
      type: dto.type,
    };
  },

  toApiDto(domain: Fragment): FragmentApiDto {
    return {
      id: domain.id,
      type: domain.type,
    };
  },
};
