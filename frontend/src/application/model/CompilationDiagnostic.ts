export interface CompilationDiagnostic {
  readonly code: string;
  readonly message: string;
  readonly phase?: string;
  readonly sourceFileName?: string;
  readonly range?: { readonly startOffset: number; readonly endOffset: number };
  readonly line?: number;
  readonly column?: number;
}
