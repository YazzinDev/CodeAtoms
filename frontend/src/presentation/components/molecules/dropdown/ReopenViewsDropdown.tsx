import type { TraceTab } from "../../../../application/services/TraceTabService";
import type { Representation } from "../../../../domain/model/representation/Representation";
import type { RepresentationId } from "../../../../domain/model/representation/RepresentationId";
import { Dropdown } from "./Dropdown";
import { DropdownRow } from "./DropdownRow";
import { SvgIcon } from "../../atoms/SvgIcon";
import plusIconUrl from "../../../assets/icons/controls/plus.svg";

interface ReopenViewsDropdownProps {
  readonly closedTabs: readonly TraceTab[];
  readonly hiddenRepresentations: readonly Representation[];
  readonly onReopenTraceTab: (tabKey: string) => void;
  readonly onReopenRepresentation: (representationId: RepresentationId) => void;
}

/** Lets users reopen closed tabs and hidden representations of the active file. */
export function ReopenViewsDropdown(props: ReopenViewsDropdownProps) {
  // An empty menu has no views to reopen.
  if (props.closedTabs.length === 0 && props.hiddenRepresentations.length === 0) {
    return null;
  }

  return (
    <Dropdown
      label="Reopen tabs and representations"
      triggerKind="icon"
      showHeading={false}
      trigger={<SvgIcon iconUrl={plusIconUrl} size={14} />}
    >
      {(closeDropdown) => (
        <>
          {props.closedTabs.length > 0 && (
            <div className="ui-dropdown__group" role="group" aria-label="Tabs">
              <div className="ui-dropdown__group-label" aria-hidden="true">
                Tabs
              </div>
              {props.closedTabs.map((traceTab) => (
                <DropdownRow
                  key={traceTab.key}
                  label={traceTab.label}
                  onSelect={() => {
                    props.onReopenTraceTab(traceTab.key);
                    closeDropdown();
                  }}
                />
              ))}
            </div>
          )}
          {props.hiddenRepresentations.length > 0 && (
            <div className="ui-dropdown__group" role="group" aria-label="Representations">
              <div className="ui-dropdown__group-label" aria-hidden="true">
                Representations
              </div>
              {props.hiddenRepresentations.map((representation) => (
                <DropdownRow
                  key={representation.id}
                  label={representation.displayName ?? representation.stage}
                  onSelect={() => {
                    props.onReopenRepresentation(representation.id);
                    closeDropdown();
                  }}
                />
              ))}
            </div>
          )}
        </>
      )}
    </Dropdown>
  );
}
