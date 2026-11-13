import type { Fragment } from "../../../domain/model/fragment/Fragment";
import type { FragmentDbDto } from "../dto/FragmentDbDto";

/** Maps fragment identifiers and types between domain objects and database records. */
export const FragmentDbMapper = {
  toDomain(storedFragment: FragmentDbDto): Fragment {
    return {
      id: storedFragment.id,
      type: storedFragment.type,
    };
  },

  toDbDto(fragment: Fragment): FragmentDbDto {
    return {
      id: fragment.id,
      type: fragment.type,
    };
  },
};
