import type { Fragment } from "../../domain/model/fragment/Fragment";
import type { FragmentDto } from "../dto/FragmentDto";

/**
 * Bidirectional mapper translating between Fragment domain model and FragmentDto wire format.
 */
export const FragmentMapper = {
  toDomain(dto: FragmentDto): Fragment {
    return {
      id: dto.id,
      type: dto.type,
    };
  },

  toDto(domain: Fragment): FragmentDto {
    return {
      id: domain.id,
      type: domain.type,
    };
  },
};
