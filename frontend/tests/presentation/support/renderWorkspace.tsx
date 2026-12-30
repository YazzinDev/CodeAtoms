import { render } from "@testing-library/react";
import type { WorkspaceRepository } from "../../../src/application/ports/WorkspaceRepository";
import { CompilationWorkspace } from "../../../src/presentation/components/pages/CompilationWorkspace";
import { workspaceAdapters } from "./workspaceAdapters";

/** Waits for the restored project or bundled example to appear in the workbench. */
export async function renderWorkspace(repository: WorkspaceRepository) {
  const view = render(<CompilationWorkspace {...workspaceAdapters} repository={repository} />);
  await view.findByRole("tablist", { name: "Trace source files" });
  return view;
}
