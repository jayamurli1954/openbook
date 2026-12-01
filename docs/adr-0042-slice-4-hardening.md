# ADR-0042 Slice 4: Paperback PDF Hardening and Closure — Implementation Proposal

- **Status:** Implemented on main (PR #217)
- **Date:** 2026-12-01
- **Parent architecture:** ADR-0042 — Print-Ready Paperback PDF Architecture, §4 invariants, §7 Slice 4
- **Scope:** end-to-end English and Kannada tests of the whole paperback path, the maintainer's book exported through the app and compared with the file uploaded to KDP, the KDP Print Previewer check, and closure of the ADR-0042 sequence
- **Implementation authorization:** Granted for this slice only; close without waiting for a KDP Print Previewer check (maintainer, 2026-12-01: "Close without waiting")

## 1. Purpose

Prove that the three paperback slices work together as a book moves through the studio, the project package, and the Publish step, then close ADR-0042. Fix anything this turns up.

Already in place:

- **Slice 1 (PR #211):** the engine's print profile — trim sizes, mirrored margins, page numbers, no cover page, and the 700-page limit.
- **Slice 2 (PR #213):** the picture-sharpness check.
- **Slice 3 (PR #215):** the Publish step's "PDF for a paperback", the result line, and the trim remembered per book.

Each slice was tested on its own. Slice 3 already exports through the real coordinator. What is not yet tested is a whole book that is saved, reopened from its package, and then exported as a paperback, with the remembered size following it.

## 2. Slice 4 objective

1. **End-to-end tests** (`apps/desktop/src/workflow/domain/paperbackHardening.e2e.test.ts`). They follow `lessonBoxHardening.e2e.test.ts`. Each test runs for an **English** and a **Kannada** book, each with three stories, pictures, lesson boxes, and a cover:
   - **Save → Open, then export.** Package Save, Open in a new studio, and export a paperback at 5.5 × 8.5 in through the export controller (`exportFormat("pdf", { pdfProfile })`, with the Save dialog faked).
     - every page is the trim size;
     - no cover page, although the book has a cover;
     - page numbers from page 2, checked in the Typst source;
     - lesson boxes are present;
     - the result line carries the page count and the picture summary.
   - **Remembered size across a reopen.** Export at 6 × 9 in, reopen the package (same project id), and the panel's stored size reads back 6 × 9. A different book still starts at 5.5 × 8.5 in.
   - **Reading and paperback from the same book.** The reading PDF keeps the cover page and A5, and has no picture notes. The paperback has neither cover nor A5.
   - **Deterministic.** Two paperback exports of the same reopened book are byte-identical.
   - **Page limit.** A book over 700 pages gives the plain message through the controller and the author-message table.
   - These tests skip where the Typst runtime is absent (the CI `test` job), as the Slice 3 end-to-end test does. They run locally and in the Gate 6 runtime job where available.
2. **Invariant guards.** The closure record reconciles these against ADR-0042 §4:
   - the reading PDF is byte-identical to `main` before ADR-0042 (`6b5ba06`) for the fixtures and the real book;
   - no npm dependency, Tauri command, or permission was added since `6b5ba06`;
   - no Book Model or project-package change.
3. **Local check with the maintainer's book.** It is recorded in the closure record; nothing from it is committed:
   - export the cleaned Word file at 5.5 × 8.5 in through the app's own PDF path;
   - compare it with `Little_Krishnas_Wisdom_paperback_5.5x8.5.pdf`, the hand-built file uploaded to KDP: page size, page count (69 against 72), numbering, margins, lesson boxes, and pictures;
   - look at a few pages.
4. **KDP Print Previewer check (manual, by the maintainer, see §6).**
   - Upload the OpenBook-exported paperback PDF to a KDP paperback **draft** and note any issues KDP's previewer reports.
   - The live book is not changed unless the maintainer publishes.
5. **Closure:**
   - write `docs/adr-0042-closure-reconciliation.md`, covering the slice reconciliation, the invariants, the local and KDP results, and what stays deferred;
   - set the ADR-0042 status to "Slices 1–4 implemented; sequencing closed";
   - update the status docs.

## 3. Explicit exclusions

- Fixing KDP-specific findings, if any (separate authorization)
- Padding a book to a page minimum (e.g. 72 pages for Standard colour)
- Cover wraps, bleed, hardcover, running headers
- Indian print-on-demand services' own checks
- CI changes for EPUBCheck or Typst in the `test` job

## 4. Acceptance criteria

- The English and Kannada end-to-end tests pass every step in §2.1 where Typst is present.
- A reopened book exports a paperback with the trim on every page, no cover page, numbers from page 2, and its lesson boxes. The result line is correct, and the remembered size survives a reopen.
- The reading PDF is byte-identical to `6b5ba06`, and no dependency or permission was added.
- The local real-book comparison is recorded.
- The KDP result is recorded, or marked "not run".
- Desktop `npm test`, the full repository `npm test`, the app build, and CI pass. The diff stays within Slice 4.

## 5. Expected files

- `apps/desktop/src/workflow/domain/paperbackHardening.e2e.test.ts` (new), `apps/desktop/package.json` (test script)
- fixes in the paperback modules, if the tests or the real-book check find problems
- `docs/adr-0042-closure-reconciliation.md` (new), `docs/adr/0042-print-ready-paperback-pdf-architecture.md` (status line)
- status docs:
  - this proposal
  - a `docs/conversations/` record
  - `docs/IMPLEMENTATION-BACKLOG.md`
  - `docs/PRINT-READY-PDF-SELECTION.md`
  - `docs/decisions/ARCHITECTURE-DECISION-INDEX.md`
  - `PROJECT-CONTEXT.md`
  - `docs/README.md`

## 6. Decision

**Decided 2026-12-01 by the maintainer: "Close without waiting."** The options considered:


**Should closing ADR-0042 wait for a KDP Print Previewer check of an OpenBook-exported file?**

- **Recommended: close without waiting; record "not run" if needed.**
  - This matches how ADR-0038 and ADR-0041 were closed.
  - KDP has already accepted a file laid out the same way: the hand-built 5.5 × 8.5 file uses the same page setup, apart from the mirrored margins.
  - KDP's print previewer only runs online, inside a paperback's edit page. Checking an OpenBook export there means uploading it as a draft beside your live book.
- **Alternative: wait.** The record would then include KDP's own verdict on an OpenBook-made file. This is useful if you plan your next paperback straight from OpenBook.
