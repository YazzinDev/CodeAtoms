import { afterEach, describe, expect, it, vi } from "vitest";
import {
  compileJackSources,
  compilePascalSource,
} from "../../../src/infrastructure/CompilationClient";
import responsePayload from "../../fixtures/live-compilation/two-files/response.json";
import { responseWithoutBinary } from "../../fixtures/live-compilation/two-files/responseWithoutBinary";
import requestPayload from "../../fixtures/live-compilation/two-files/request.json";
import malformedResponse from "../../fixtures/http-contract/invalid-responses/malformed.txt?raw";

afterEach(() => vi.unstubAllGlobals());

describe("Spring compilation HTTP boundary", () => {
  it("sends a single Pascal source using the Pascal request contract", async () => {
    const fetchRequest = vi.fn().mockResolvedValue(new Response(JSON.stringify(responsePayload)));
    vi.stubGlobal("fetch", fetchRequest);
    const source = { sourceFileName: "example.pas", sourceCode: "program example; begin end." };
    const request = new AbortController();

    const result = await compilePascalSource(source, request.signal);

    expect(fetchRequest).toHaveBeenCalledWith(
      "/api/compilations/pascal",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ source }),
        signal: request.signal,
      }),
    );
    expect(result.kind).toBe("success");
  });

  it("sends every source in one request and restores domain relation sets", async () => {
    // Arrange
    const fetchRequest = vi.fn().mockResolvedValue(new Response(JSON.stringify(responsePayload)));
    vi.stubGlobal("fetch", fetchRequest);
    const request = new AbortController();
    const expectedClassContainment = {
      id: "R_0",
      type: "CONTAINS",
      sources: new Set(["J_0"]),
      targets: new Set(["J_1"]),
    };

    // Act
    const result = await compileJackSources(requestPayload.sources, request.signal);

    // Assert
    expect(fetchRequest).toHaveBeenCalledWith(
      "/api/compilations/jack",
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
    expect(result.trace.relations).toContainEqual(expectedClassContainment);
    expect(result.trace.representations.at(-1)?.displayName).toBe("Binary");
  });

  it("accepts a trace through Hack with a ROM warning", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify(responseWithoutBinary))),
    );

    const result = await compileJackSources(requestPayload.sources, new AbortController().signal);

    expect(result.kind).toBe("success");
    if (result.kind !== "success") {
      throw new Error("Expected compiled trace");
    }
    expect(result.trace.representations.at(-1)?.displayName).toBe("Hack");
    expect(result.warnings).toEqual(responseWithoutBinary.warnings);
  });

  it.each([400, 422, 500])("preserves diagnostics returned with HTTP %i", async (status) => {
    // Arrange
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

    // Act
    const compilation = await compileJackSources(
      requestPayload.sources,
      new AbortController().signal,
    );

    // Assert
    expect(compilation).toEqual({
      kind: "failure",
      diagnostics,
    });
  });

  it("reports an unreadable JSON response", async () => {
    // Arrange
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(malformedResponse)));

    // Act
    const compilation = compileJackSources(requestPayload.sources, new AbortController().signal);

    // Assert
    await expect(compilation).rejects.toThrow("unreadable response");
  });

  it("reports an unreachable backend without inventing compiler diagnostics", async () => {
    // Arrange
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    // Act
    const compilation = compileJackSources(requestPayload.sources, new AbortController().signal);

    // Assert
    await expect(compilation).rejects.toThrow("unreachable");
  });

  it("preserves cancellation for the caller to ignore", async () => {
    // Arrange
    const request = new AbortController();
    request.abort();
    const cancellation = new DOMException("Cancelled", "AbortError");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(cancellation));

    // Act
    const compilation = compileJackSources(requestPayload.sources, request.signal);

    // Assert
    await expect(compilation).rejects.toBe(cancellation);
  });
});
