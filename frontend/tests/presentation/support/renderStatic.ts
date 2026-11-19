import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { within } from "@testing-library/dom";

/** Queries server-rendered content without creating browser layout or mounting effects. */
export function renderStatic(component: ReactElement) {
  const container = document.createElement("div");
  // Accessible names resolve heading IDs against the root of the rendered markup.
  document.createDocumentFragment().append(container);
  container.innerHTML = renderToStaticMarkup(component);
  return { container, ...within(container) };
}
