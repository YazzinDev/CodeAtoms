import { readFile } from "node:fs/promises";
import type { Page } from "playwright-core";

export function button(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true });
}

export async function openMappings(page: Page) {
  await button(page, "Mappings").press("Enter");
  await page
    .getByRole("button", { name: "Back to compiler" })
    .and(page.locator(":focus"))
    .waitFor();
}

export async function startCompilation(page: Page) {
  await page.keyboard.press("Tab");
  await page.locator('input[type="file"]').setInputFiles({
    name: "Main.jack",
    mimeType: "text/plain",
    buffer: Buffer.from("class Main {}"),
  });
}

export async function showCompilationError(page: Page) {
  const diagnostics = Array.from({ length: 30 }, (_, index) => ({
    code: "SYNTAX_ERROR",
    message: "Expected expression",
    line: index + 1,
  }));
  await page.route("**/api/compilations/jack", (route) =>
    route.fulfill({ status: 400, json: { diagnostics } }),
  );
  await startCompilation(page);
  const dialog = page.getByRole("dialog", { name: "Compilation error" });
  await dialog.waitFor();
  return dialog;
}

export async function showCompilationWarning(page: Page) {
  const fixture = new URL(
    "../../fixtures/live-compilation/optimization-control-flow/response.json",
    import.meta.url,
  );
  const { trace } = JSON.parse(await readFile(fixture, "utf8"));
  const warnings = [{ code: "INCOMPLETE_VM_HACK_MAPPINGS", message: "Missing mappings" }];
  await page.route("**/api/compilations/jack", (route) =>
    route.fulfill({ json: { trace, warnings } }),
  );
  await startCompilation(page);
  await page.getByRole("dialog", { name: "Compilation completed with warnings" }).waitFor();
}

export async function showImportConfirmation(page: Page) {
  await page.getByLabel("Import mapping file").setInputFiles({
    name: "mappings.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ mappings: [{ vm: "add", hack: ["D=M"] }] })),
  });
  await page.getByRole("dialog", { name: "Replace mappings?" }).waitFor();
}
