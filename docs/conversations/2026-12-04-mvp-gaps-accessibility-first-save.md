# Conversation Record — MVP gaps G2 + G3: accessibility baseline and first-save id

- **Date:** 2026-12-04
- **Participants:** Maintainer + coding agent
- **Topic:** Closing two of the three gaps found by the MVP-READY review
- **Related:** `docs/MVP-READY-REVIEW.md` (PR #219); `docs/mvp-gaps-accessibility-first-save.md`; `docs/ACCESSIBILITY-BASELINE.md`

## Context

The MVP-READY review found three gaps. The maintainer chose "Close gaps first". The proposal asked whether EPUBs should claim formal accessibility conformance; the maintainer chose "List features only".

## Decisions

1. **The accessibility baseline is written down**, with the code or test behind each check.
2. **Every EPUB declares its accessibility**, derived from the book (EPUB Accessibility 1.1):
   - access modes;
   - sufficient access modes;
   - features: structural navigation, table of contents, reading order, and alternative text only when every picture is described;
   - hazard: none;
   - a plain summary.

   No `conformsTo` claim. EPUB bytes change once for all books. HTML and PDF are unchanged.
3. **The first package save writes the project's permanent id**, so manifests never change id between saves.
4. **G1** (a first-time user walkthrough) stays manual, as described in the proposal §7.
5. **Process:** Draft PR → CI/DCO → merge only on the maintainer's authorization.

## Outcomes

- Branch `feat/mvp-gaps-accessibility-first-save`.
- Full repository `npm test`: 890 tests, none failed or skipped. EPUBCheck reports zero messages on the new EPUB tests.
- **The maintainer's book:**
  - its EPUB declares `alternativeText`, with the summary "All 26 pictures have text descriptions.";
  - EPUBCheck reports 0 fatals, 0 errors, 0 warnings, and 0 infos.
