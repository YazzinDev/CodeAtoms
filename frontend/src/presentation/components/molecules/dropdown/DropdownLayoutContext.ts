import { createContext } from "react";

/** Compact headers expand choices within the header's scrollable controls. */
export const DropdownLayoutContext = createContext<"floating" | "inline">("floating");
