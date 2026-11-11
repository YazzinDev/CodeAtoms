# Pascal observer review

## Scope and constraints

The review covers the working tree and staged changes against HEAD, including untracked observer files. The root, backend and frontend AGENTS.md files define the conventions. This checkout has no docs/adr directory.

Stups generates the templates without changes to its CodeGenerator. The observed visitor associates returned templates with parse-tree nodes. PascalTemplateObserver resolves render occurrences and their ranges. The compiler reports the checked tree and rendered output through PascalCompilationObserver. PascalCompilationTraceObserver collects the fragments and relations in an immutable PascalCompilationObservations snapshot.

PascalCompilationService owns the observer for one run. After successful compilation it creates CollectedPascalCompilation from the source, compiler result and observation snapshot. PascalTraceAssemblyService calls separate source, parse-tree and Jasmin projection services. The projections reuse the collected fragments. Application validates the complete trace before returning it.

PascalFragmentType describes source roles such as declared variables, assignment targets, variable references, constants and operators. Source fragments cover these language constructs. Every parser node remains in the parse-tree representation. Grammar wrappers, punctuation and other nodes without a source role use PASCAL_SYNTAX and have no source fragment. Source containment connects each construct to its nearest enclosing source construct. JasminFragmentType defines the rendered template categories. The trace observer assigns these enums from parser context and template definition names. Backend and frontend use the same enum values, checked through the shared contract fixture. The common FragmentType remains open to other producers.

## Instructions for Codex

| Priority | Area | Required state |
| --- | --- | --- |
| P1 | Identity | Template and source-node associations use object identity. Repeated render occurrences retain separate ranges. |
| P1 | Output | Observer rendering matches the original generator output exactly. |
| P2 | Responsibilities | The external trace observer creates fragments and relations. Application bundles the complete result. Assembly delegates to representation projection services. |
| P2 | Simplicity | Jasmin fragment IDs derive from render indices. Parent references need no additional fragment lookup map. |
| P2 | Naming | Collaborators identify their full responsibility. Compiler results contain the parse tree and Jasmin text. Observation snapshots contain trace data. API DTO conversions use toApiDto. |
| P2 | Tests | Mapping assertions live beside trace assembly tests. HTTP tests exercise serialization, statuses and validation. Concurrent runs are tested through Application. |

## Redundancy checklist

- [x] Production observer tests cover nested templates, repeated literals and UTF-16 output positions.
- [x] Output comparisons use the original generator directly, without a second test-only observer.
- [x] JSON response checks reuse shared assertions.
- [x] Pascal mapping tests use a dedicated assertion class with descriptive checks.
- [x] Parse-tree nodes remain the compiler's actual objects. No intermediate tree model is required.
- [x] Identity sets retain distinct equal-valued nodes and expose immutable snapshots.

## Assessment

The observer is suitable for evaluating source-to-template trace mappings while keeping the original generator intact. Each compilation owns its mutable state. Relations have deterministic ordering. ANTLR and StringTemplate dependencies stay in the Pascal integration. The shared trace contract has no parser types.

The implementation deliberately observes template blocks. A block can contain several Jasmin instructions. Tokens and declarations that the generator reads directly do not automatically receive their own template association. Generated fields and implicit casts are examples where finer mappings need explicit observation.

The visitor depends on Stups traversal behavior. It covers visit, inherited child traversal and direct statement-list calls. Generator changes require checking those paths. The renderer also depends on StringTemplate's Interpreter, InstanceScope and debug event API.

## Improvement opportunities

- Measure compilation time, allocation and trace size with and without observation. Debug rendering retains events that the trace does not use.
- Evaluate whether the compiler and trace pipeline can operate without source offsets. Identify the code changes needed to remove or replace source-offset dependencies.
- Define which source constructs need finer Jasmin mappings before adding callbacks. Keep generated support code distinguishable from directly observed source constructs.
- Extend fixture coverage when traversal or template definitions change. Preserve exact output comparisons alongside mapping assertions.

## Verification

The complete backend clean test run passes. The eleven CompilationClient tests and the frontend type check pass. TypeScript reports no suggestion diagnostics for CompilationClient. Backend checks include output comparisons for nine Stups scenarios, graph validation, identity semantics and concurrent trace determinism.
