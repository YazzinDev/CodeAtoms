import { afterEach, describe, expect, it, vi } from "vitest";
import { compileJackSources } from "../../src/infrastructure/api/CompilationClient";
import responsePayload from "../fixtures/live-compilation/two-files/response.json";
import requestPayload from "../fixtures/live-compilation/two-files/request.json";

afterEach(() => vi.unstubAllGlobals());

describe("Spring compilation HTTP boundary", () => {
  it("sends every source in one request and restores domain relation sets", async () => {
    const fetchRequest = vi.fn().mockResolvedValue(new Response(JSON.stringify(responsePayload)));
    vi.stubGlobal("fetch", fetchRequest);
    const request = new AbortController();
    const result = await compileJackSources(requestPayload.sources, request.signal);
    expect(fetchRequest).toHaveBeenCalledWith(
      "/api/compilations",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify(requestPayload),
        signal: request.signal,
      }),
    );
    expect(result.kind).toBe("success");
    if (result.kind !== "success") {
      throw new Error("Expected compiled trace");
    }
    expect(result.trace.relations[0].sources).toBeInstanceOf(Set);
    expect(result.trace.representations.at(-1)?.stage).toBe("BINARY");
  });

  it.each([400, 422, 500])("preserves diagnostics returned with HTTP %i", async (status) => {
    const diagnostics = [
      {
        code: "UNKNOWN_VARIABLE",
        message: "Unknown variable missing.",
        sourceFileName: "Helper.jack",
        line: 3,
        column: 12,
      },
    ];
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ diagnostics }), { status })),
    );
    expect(await compileJackSources(requestPayload.sources, new AbortController().signal)).toEqual({
      kind: "failure",
      diagnostics,
    });
  });

  it.each(["not JSON", JSON.stringify({ trace: {} }), JSON.stringify({ representations: [] })])(
    "rejects malformed success responses",
    async (payload) => {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(payload)));
      await expect(
        compileJackSources(requestPayload.sources, new AbortController().signal),
      ).rejects.toThrow();
    },
  );

  it("reports an unreachable backend without inventing compiler diagnostics", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(
      compileJackSources(requestPayload.sources, new AbortController().signal),
    ).rejects.toThrow("unreachable");
  });

  it("preserves cancellation for the caller to ignore", async () => {
    const request = new AbortController();
    request.abort();
    const cancellation = new DOMException("Cancelled", "AbortError");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(cancellation));
    await expect(compileJackSources(requestPayload.sources, request.signal)).rejects.toBe(
      cancellation,
    );
  });
});
