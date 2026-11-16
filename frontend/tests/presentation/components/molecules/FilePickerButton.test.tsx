// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FilePickerButton } from "../../../../src/presentation/components/molecules/FilePickerButton";

afterEach(cleanup);

describe("File picker button", () => {
  it("ignores cancellation and allows the same files to be selected again", () => {
    // Arrange
    const onFilesSelected = vi.fn();
    const selectedFiles = [
      new File(["class Main {}"], "Main.jack"),
      new File(["class Helper {}"], "Helper.jack"),
    ];
    const view = render(
      <FilePickerButton
        label="Open files"
        appearance="primary"
        iconUrl="plus.svg"
        inputLabel="Source files"
        accept=".jack"
        multiple
        onFilesSelected={onFilesSelected}
      />,
    );
    const fileInput = view.getByLabelText("Source files") as HTMLInputElement;

    // Act
    fireEvent.change(fileInput, { target: { files: [] } });
    expect(onFilesSelected).not.toHaveBeenCalled();
    // The browser supplies a path after choosing files. JSDOM does not create it.
    Object.defineProperty(fileInput, "value", {
      configurable: true,
      writable: true,
      value: "C:\\fakepath\\Main.jack",
    });
    fireEvent.change(fileInput, { target: { files: selectedFiles } });

    // Assert
    expect(fileInput.value).toBe("");
    expect(onFilesSelected).toHaveBeenCalledExactlyOnceWith(selectedFiles);
    fireEvent.change(fileInput, { target: { files: selectedFiles } });
    expect(onFilesSelected).toHaveBeenCalledTimes(2);
    expect(onFilesSelected).toHaveBeenLastCalledWith(selectedFiles);
  });
});
