import "./RamValueComparisonTable.css";

export interface RamValueComparison {
  readonly address: number;
  readonly initialValue: number;
  readonly expectedValue: number;
  readonly actualValue: number;
}

// These RAM cells hold the named pointers used by the Hack VM.
const VM_POINTER_NAMES: ReadonlyMap<number, string> = new Map([
  [0, "SP"],
  [1, "LCL"],
  [2, "ARG"],
  [3, "THIS"],
  [4, "THAT"],
]);

/** Lines up the starting, expected and observed values for one RAM cell. */
export function RamValueComparisonTable({
  comparison,
}: {
  readonly comparison: RamValueComparison;
}) {
  const ramAddress = `RAM[${comparison.address}]`;
  const pointerName = VM_POINTER_NAMES.get(comparison.address);
  const addressLabel = pointerName === undefined ? ramAddress : `${pointerName} (${ramAddress})`;

  return (
    <table className="ram-value-comparison" aria-label={`RAM values for ${addressLabel}`}>
      <thead>
        <tr>
          <th scope="col">Address</th>
          <th scope="col">Initial</th>
          <th scope="col">Expected</th>
          <th scope="col">Actual</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th scope="row">
            <code>{addressLabel}</code>
          </th>
          <td>{comparison.initialValue}</td>
          <td>{comparison.expectedValue}</td>
          <td>{comparison.actualValue}</td>
        </tr>
      </tbody>
    </table>
  );
}
