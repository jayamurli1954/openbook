# ADR-0042 Print-Ready Paperback PDF — Closure & Reconciliation

- **Status:** Implementation-complete (Slice 4 merged in PR #217, `27a912e`); closure/reconciliation record
- **Date:** 2026-12-01
- **Baseline:** `main` at `644e3d0` plus Slice 4; pre-ADR-0042 `main` is `6b5ba06`
- **Implementation authorization:** Completed for the four approved ADR-0042 slices; no further ADR-0042 slice is authorized by this record

## 1. Slice reconciliation

| Slice | Scope | Result |
|---|---|---|
| — | Selection + ADR-0042 | Accepted — PR #209 (status PR #210) |
| 1 | Print profile in the PDF engine | Done — PR #211 (status PR #212) |
| 2 | Picture check for print | Done — PR #213 (status PR #214) |
| 3 | Paperback PDF in the Export step | Done — PR #215 (status PR #216) |
| 4 | Hardening, real-book check, closure | Done — PR #217 (status PR closes the sequence) |

## 2. Invariants (ADR-0042 §4)

1. **The reading PDF is unchanged.** Its source and bytes are identical to `6b5ba06` for the four fixtures and the maintainer's book.
2. **A print PDF has the trim size on every page, numbers on pages 2–n, and no cover page, even when the book has a cover.** English and Kannada end-to-end tests cover this after package Save → Open, through the export controller.
3. **Margins are 0.75 in inside and 0.5 in outside.** Measured on the real book: text and pictures stay at least 0.68 in and 0.43 in from the edges. Hanging punctuation reaches slightly into the margin but stays above KDP's minimums. Books over 700 pages are refused with a plain message, tested end to end.
4. **Deterministic:** two paperback exports of a reopened book are byte-identical.
5. **The picture check matches an independent measurement** (PyMuPDF) for all 26 pictures, and never blocks an export.
6. **English and Kannada books render the same text, fonts, and lesson boxes** in both PDFs.
7. **Nothing else changed:**
   - no Book Model or package change;
   - no npm dependency, lock-file, Tauri command, permission, or font change since `6b5ba06`;
   - the only `package.json` changes are a browser-safe `@openbook/pdf/print-profile` subpath and the desktop test list.
8. **No AI dependency.**

## 3. Real book

The cleaned Word file was exported at 5.5 × 8.5 in through the app's own PDF path and compared with `Little_Krishnas_Wisdom_paperback_5.5x8.5.pdf`, the hand-built file uploaded to KDP:

| | OpenBook export | Hand-built KDP file |
|---|---|---|
| Pages | 69 | 72 |
| Size | 5.5 × 8.5 in, every page | 5.5 × 8.5 in, every page |
| Numbers | pages 2–n | pages 2–n |
| Closest to inside / outside edge | 0.68 / 0.43 in (mirrored) | 0.62 / 0.62 in (symmetric) |
| Lesson boxes / pictures | 25 / 26 | 25 / 26 |
| Page-2 heading | "eBook for bedtime reads." (book's own text) | edited to "A book for bedtime reads." |

The result line read: "Saved the paperback PDF: 69 pages, 5.5 × 8.5 in. Upload your cover separately. 21 pictures print at 220–241 dpi. They should look fine; 300 dpi is ideal." The maintainer later uploaded a 73-page "✨ What We Learned" version, built outside the repository.

## 4. KDP Print Previewer

Not run on an OpenBook-exported file. The maintainer chose to close without waiting ("Close without waiting", 2026-12-01). KDP accepted the hand-built file, which has the same trim and numbering.

## 5. Found during this slice

**The first package save writes a placeholder project id.** The very first save to a project folder writes a `pkg-…` id into the manifest, while every later save (autosave included) writes the stable `proj-…` id. A paperback size remembered in that first session is lost only if the book is reopened before any further save. The cause is in the existing save path (ADR-0031 area), outside ADR-0042, so it is left for a separate fix. The end-to-end test saves twice, as autosave would.

## 6. Still deferred

- A stable project id from the first package save (§5)
- Padding to a page minimum (e.g. KDP Standard colour's 72 pages)
- Cover wraps, bleed, hardcover, running headers, Roman numerals
- EPUBCheck and Typst in the CI `test` job (the end-to-end tests skip there)
