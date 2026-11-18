// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { RamValueComparisonTable } from "../../../../src/presentation/components/atoms/RamValueComparisonTable";

afterEach(cleanup);

describe("RAM value comparison", () => {
  it.each([
    [0, "SP (RAM[0])"],
    [1, "LCL (RAM[1])"],
    [2, "ARG (RAM[2])"],
    [3, "THIS (RAM[3])"],
    [4, "THAT (RAM[4])"],
    [5, "RAM[5]"],
    [17, "RAM[17]"],
  ])("labels address %i as %s", (address, addressLabel) => {
    const view = render(
      <RamValueComparisonTable
        comparison={{ address, initialValue: 256, expectedValue: 257, actualValue: 256 }}
      />,
    );

    expect(view.getByRole("rowheader", { name: addressLabel })).toBeDefined();
  });
});
