# OpenBook — Accessibility Baseline

- **Status:** Baseline for ROADMAP Phase 1 gate requirement "Accessibility baseline checks pass" (MVP gap G2)
- **Date:** 2026-12-04
- **Record:** `docs/mvp-gaps-accessibility-first-save.md`; `docs/MVP-READY-REVIEW.md`

This is what OpenBook guarantees today for the books it makes and for its own screens, and where each guarantee is checked. It is a baseline, not a conformance claim: EPUBs list their features but do not claim WCAG or EPUB Accessibility conformance (maintainer, 2026-12-02: "List features only").

## 1. Books (EPUB)

| Check | How OpenBook meets it | Checked by |
|---|---|---|
| Pictures have text descriptions | Each picture's description is its `alt` text. A missing one gives a `MISSING_ALT_TEXT` note naming the picture, and the EPUB's accessibility summary says how many lack one. | `packages/epub/src/assets/asset-pipeline.ts`; EPUB picture tests; G2 accessibility tests |
| The book's language is declared | `dc:language` in the package, and `lang`/`xml:lang` on every page | `packages/epub/src/xhtml-serializer.ts`, `opf-serializer.ts`; EPUB tests; EPUBCheck |
| Reading order follows the outline | The spine follows front matter → chapters → back matter, as in the Structure step | EPUB spine tests; Structure Studio e2e |
| Real headings | Section titles are `h1`; author headings keep their level | `xhtml-serializer.ts`; EPUB tests |
| Navigation | A navigation document with a table of contents and landmarks (cover, title page, body) | `nav-serializer.ts`; EPUB nav tests; EPUBCheck |
| Set-apart text is semantic | Lesson boxes are `role="note"` with a title, not only a coloured frame | ADR-0041 engine tests |
| Accessibility metadata | Derived from the book: `schema:accessMode`, `accessModeSufficient`, `accessibilityFeature` (structural navigation, table of contents, reading order, and alternative text when every picture is described), `accessibilityHazard` none, and a plain `accessibilitySummary` | `accessibilityMetadata` in `opf-serializer.ts`; G2 tests in `epub.test.ts` |
| Valid package | EPUBCheck 5.3.0 reports no errors or warnings | Gate 5 CI job; EPUB tests with the local runtime |
| Non-Latin scripts | Kannada and mixed-script books keep their text and language | Indic fixtures; Kannada e2e tests |

## 2. The app's own screens

| Check | Checked by |
|---|---|
| Text and controls meet colour contrast | `studioShellHardening` contrast test (ADR-0039 Slice 7) |
| Keyboard users can skip to the book and reach each step | `studioShellHardening` keyboard test |
| Plain language, no internal terms in messages and the Guide | `findInternalTerms` checks across the UI tests |

## 3. Not in the baseline yet

- Tagged (accessible) PDF
- Automated audits with external tools (e.g. DAISY Ace)
- A formal conformance claim (`dcterms:conformsTo`)
- Screen-reader testing of the app with real assistive technology
