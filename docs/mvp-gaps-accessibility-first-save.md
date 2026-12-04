# MVP Gaps G2 + G3: Accessibility Baseline and Stable First-Save Id — Implementation Proposal

- **Status:** Implemented on main (PR #220)
- **Date:** 2026-12-01
- **Parent:** `docs/MVP-READY-REVIEW.md` §4 (gaps G2, G3) and §6 (maintainer: "Close gaps first")
- **Scope:**
  - G2: write the accessibility baseline down, and have every EPUB declare its accessibility features.
  - G3: the first package save writes the book's permanent project id.
  - G1 (the first-time user walkthrough) is manual. It is described in §7 and tracked in the review.
- **Implementation authorization:** Granted for this proposal only; the EPUB lists features and makes no conformance claim (maintainer, 2026-12-02: "List features only")

## 1. Purpose

### G2 — accessibility baseline

ROADMAP Phase 1 requires "accessibility baseline checks pass", but no baseline is written down. OpenBook already does several of the right things:

- picture descriptions, with a `MISSING_ALT_TEXT` note when one is missing;
- `lang` on every document;
- a navigation document and landmarks;
- headings in reading order;
- lesson boxes marked as `role="note"`;
- colour-contrast and keyboard tests for the app (ADR-0039 Slice 7).

But the EPUB never says so. Reading systems and stores (KDP asked on upload) look for EPUB Accessibility 1.1 metadata in the package document, and OpenBook writes none.

### G3 — the first save

ADR-0042 Slice 4 found that the first package save writes a placeholder project id. `saveProject` commits the package before the session is bound to its project, so the manifest gets the temporary `pkg-…` id. Every later save writes the permanent `proj-…` id. No book content is lost, but anything keyed by the project id can be, such as the paperback trim remembered on this computer.

## 2. Objective

1. **The baseline, written down** (`docs/ACCESSIBILITY-BASELINE.md`). Each check lists the code or test that enforces it:
   - every picture has a description, or the export reports which ones don't;
   - the book's language is set on the package and on every page;
   - reading order follows the outline; headings are real headings, with no skipped levels from OpenBook's own output;
   - a navigation document with a table of contents and landmarks;
   - lesson boxes and other set-apart text are marked semantically, not by colour alone;
   - the app's own screens: contrast and keyboard use (existing ADR-0039 tests).
2. **EPUB accessibility metadata** (`@openbook/epub`, OPF serializer). Each EPUB declares, derived from the book:
   - `schema:accessMode`: `textual`, plus `visual` when the book has pictures;
   - `schema:accessModeSufficient`: `textual` when every picture has a description, and always `textual,visual` when there are pictures;
   - `schema:accessibilityFeature`: `structuralNavigation`, `tableOfContents`, `readingOrder`, plus `alternativeText` only when every picture has a description;
   - `schema:accessibilityHazard`: `none`;
   - `schema:accessibilitySummary`: a short generated sentence, for example "This ebook has a table of contents and headings for navigation. All 26 pictures have text descriptions." Partial coverage is said plainly: "3 of 26 pictures have no description."
3. **Effect on existing books.** Every EPUB gains these few `<meta>` lines, so EPUB bytes change once for all books. That is intended, and it updates the "unchanged EPUB" checks recorded by ADR-0038, ADR-0041, and ADR-0042. HTML and PDF are unchanged.
4. **G3 fix** (`desktopStudioCoordinator.saveProject`). When the session is not yet bound, the package is committed with the project id that the SQLite save will use, so the first manifest and every later one agree. A regression test covers save → reopen → reopen with the same id from the very first save. The extra save added to `paperbackHardening.e2e.test.ts` as a workaround is removed.
5. **Tests:**
   - OPF metadata for: no pictures; all pictures described; some not described; Kannada language;
   - EPUBCheck 5.3.0 on generated books, with zero messages (CI Gate 5 job and locally);
   - the summary sentence passes the plain-language checks;
   - the G3 regression test.
   - The maintainer's book: the EPUB declares `alternativeText` (all 26 pictures are described) and still passes EPUBCheck with no messages.

## 3. Explicit exclusions

- Claiming formal conformance (`dcterms:conformsTo` EPUB Accessibility / WCAG): see §6
- Automated accessibility audits with external tools (e.g. DAISY Ace: a large Node + browser dependency)
- Tagged or accessible PDF
- Changing how pictures get descriptions (the Write step and Word import already carry them)
- Any Book Model change

## 4. Acceptance criteria

- `docs/ACCESSIBILITY-BASELINE.md` lists each check and the test that enforces it.
- Every EPUB carries the accessibility metadata above, derived correctly from the book. EPUBCheck reports zero messages on fixtures and the real book.
- The first package save writes the permanent project id. Save → reopen → reopen keeps one id, and the paperback test no longer needs its extra save.
- HTML and PDF outputs are unchanged.
- The full repository `npm test`, the app build, and CI pass. The diff stays within this proposal.

## 4a. Results

- **G2:**
  - `docs/ACCESSIBILITY-BASELINE.md` lists each check and where it is enforced.
  - Every EPUB now carries the metadata, through `accessibilityMetadata` in the OPF serializer and facts counted by the EPUB builder.
  - New tests cover: no pictures, all pictures described, some undescribed, and no `conformsTo`.
  - EPUBCheck 5.3.0 reports zero messages on an English and a Kannada book with pictures.
  - The maintainer's book declares `alternativeText`. Its summary reads "This ebook has a table of contents and headings for navigation, and its text follows the reading order. All 26 pictures have text descriptions." EPUBCheck reports 0 fatals, 0 errors, 0 warnings, and 0 infos.
- **G3:**
  - `saveProject` now gives the package the project's own id before the first commit.
  - A new test checks the manifest after the first save, then two reopens, all with one id.
  - The extra save in `paperbackHardening.e2e.test.ts` was removed, and that test still passes.
- **Tests:** the full repository `npm test` covers 12 workspaces and 890 tests, with none failed and none skipped.

## 5. Expected files

- `docs/ACCESSIBILITY-BASELINE.md` (new)
- `packages/epub/src/opf-serializer.ts`, `epub-builder.ts`, types, tests
- `apps/desktop/src/domain/desktopStudioCoordinator.ts`, a coordinator test, `paperbackHardening.e2e.test.ts`
- status docs: this proposal, a `docs/conversations/` record, `docs/MVP-READY-REVIEW.md` (G2 and G3 rows), `docs/IMPLEMENTATION-BACKLOG.md`, `PROJECT-CONTEXT.md`

## 6. Decision

**Decided 2026-12-02 by the maintainer: "List features only."** The options considered:


**Should the EPUB claim formal accessibility conformance?**

- **Recommended: no. List the features only.**
  - The metadata states what the book really has (navigation, descriptions, no hazards). That is true for every OpenBook book and needs no audit.
  - A conformance claim (`dcterms:conformsTo` "EPUB Accessibility 1.1 – WCAG 2.x Level AA") promises a full audit, which OpenBook doesn't run.
- **Alternative: claim WCAG AA conformance when every picture is described.** Stores show it more prominently, but the claim could be wrong for books with complex content, and the author would be the one making it.

## 7. G1 — the first-time walkthrough (manual)

Someone who hasn't used OpenBook, or you without my help, makes a short book in the app using only its screens and the Guide panel:

1. Start a new book and choose a book type.
2. Write two short chapters, one with a picture and a description.
3. Pick a design, then fill in Details (metadata) and add a Cover.
4. Check the book, then export the EPUB.
5. Open it in Kindle Previewer.

Note every place where they hesitate, look for help, or get stuck. Those notes go into the review. Anything that blocks the path is fixed before `MVP-READY` is declared.
