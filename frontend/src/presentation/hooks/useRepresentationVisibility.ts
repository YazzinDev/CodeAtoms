import { useCallback, useMemo, useState } from "react";
import type { RepresentationId } from "../../domain/model/representation/RepresentationId";
import type { RepresentationChoice } from "../model/prepareTracePanels";

/** Each prepared source tab starts with all its representations visible. */
export function useRepresentationVisibility(choices: readonly RepresentationChoice[]) {
  const [previousChoices, setPreviousChoices] = useState(choices);
  const [hiddenRepresentationIds, setHiddenRepresentationIds] = useState<
    ReadonlySet<RepresentationId>
  >(new Set());

  // A new tab or trace has its own prepared choices, even if representation IDs coincide.
  if (choices !== previousChoices) {
    setPreviousChoices(choices);
    setHiddenRepresentationIds(new Set());
  }

  const toggleVisibility = useCallback((representationId: RepresentationId): void => {
    setHiddenRepresentationIds((previousHiddenIds) => {
      const nextHiddenIds = new Set(previousHiddenIds);
      if (nextHiddenIds.has(representationId)) {
        nextHiddenIds.delete(representationId);
      } else {
        nextHiddenIds.add(representationId);
      }
      return nextHiddenIds;
    });
  }, []);

  const visibleChoices = useMemo(
    () => choices.filter(({ value }) => !hiddenRepresentationIds.has(value)),
    [choices, hiddenRepresentationIds],
  );
  const hiddenRepresentations = choices
    .filter(({ value }) => hiddenRepresentationIds.has(value))
    .map(({ representation }) => representation);

  return { visibleChoices, hiddenRepresentations, toggleVisibility };
}
