# #580: the parity suite's harness and fixtures join triage's safety list

- **What:** `test/harness/` and `test/fixtures/` are flagged as safety-layer edits by
  folder, beside `test/parity/` (`scripts/triage/changes.mjs`, `SAFETY_CORE_FOLDERS`).
- **Why:** the parity suite proves the CLI and MCP stay 1:1 only as well as the fakes and
  examples it runs on. A dropped example or a looser fake weakens it as much as an edit to
  the suite, so it is listed at the top of a triage draft the same way.
- **Where it went by default:** the whole of `test/fixtures/` is flagged, not only the
  `<area>.fixture.ts` files, so the JMESPath and TOON compliance fixtures (which guard
  `--select` and `--output-format`) are flagged too. An area's fixture stays that area's own
  file and stays open to a fix: flagging adds a line to the draft, it refuses nothing.
