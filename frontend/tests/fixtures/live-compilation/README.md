# Live Spring compilation fixtures

Captured from Spring POST /api/compilations with the current compiler.
Each request.json contains the exact submitted sources. response.json is the complete
HTTP success envelope, including binary output. Tests never regenerate these files.

- two-files: Main.compute calls Helper.value, which returns 2 + 3. No bootstrap.
- bootstrap: Main.main and an explicit project Sys.init that calls Main.main and returns.
  This replaces the bundled Sys class and keeps the startup trace small.
- os-standalone: Helper.twice uses Math.multiply. Required OS functions are included
  without Main.main or bootstrap.

LiveCompilationContract tests check all five stages, file ownership, startup/OS
ownership, deepest text selection and the selected literal's binary word against
independent expectations. CompilationClient tests use these envelopes at the HTTP boundary.

VM instructions map to complete Hack expansions. Hack instructions contain address,
computation, destination and jump fields when present. Binary words contain their bit
fields, with mappings from the corresponding Hack fields.
