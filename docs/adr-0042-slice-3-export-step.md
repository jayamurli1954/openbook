# ADR-0042 Slice 3: Paperback PDF in the Export Step — Implementation Proposal

- **Status:** Implemented on main (PR #215)
- **Date:** 2026-12-01
- **Parent architecture:** ADR-0042 — Print-Ready Paperback PDF Architecture, §2.3, §6 (trim kept per book on this computer), §7 Slice 3
- **Scope:** the Publish step offers "PDF for a paperback" with a trim-size list. The desktop export passes the print profile to the engine and runs the picture check. After export, the step shows the page count and a short picture summary. The trim choice is remembered per book on this computer.
- **Implementation authorization:** Granted for this slice only; a book starts at 5.5 × 8.5 in until a size is remembered (maintainer, 2026-12-01: "5.5 × 8.5 in")

## 1. Purpose

Slices 1–2 (PRs #211, #213) gave the PDF engine a print profile and a picture check, but an author can't reach either from the app.

The app's export path:

- **Publish step.** It shows three export cards (EPUB, PDF, Web page) in `ExportPanel.tsx`. Each card calls `DesktopExportController.exportFormat(format)`, which then calls `ExportSaveHostAdapter`, which calls `coordinator.exportPdf()`, and a Save dialog follows.
- **The desktop app doesn't use `buildPdf`.** Its `defaultPdfPublisher` (`domain/publishingNodeHost.ts`) calls `serializeBookToTypst` and compiles with the packaged Typst runtime itself. So the print profile, the page-limit message, and the picture check must be passed through there too.
- **`PdfExportOptions` and `IPdfPublisher` take no profile today.**

## 2. Slice 3 objective

1. **Engine pass-through.**
   - `PdfExportOptions.profile?: PdfProfile` and `IPdfPublisher.publishPdf(…, { profile })`.
   - `defaultPdfPublisher`:
     - passes the profile to `serializeBookToTypst`;
     - maps a page-limit failure to the plain message (`PRINT_PAGE_LIMIT_EXCEEDED`), as `buildPdf` does;
     - for print, adds `checkPrintImages` results to the diagnostics.
   - `PdfExportResult` gains `pageCount` and `profile`. The count comes from `countPdfPages` in the coordinator, a small page-object count (see §2a).
   - The reading export is unchanged in bytes and behaviour.

2. **Publish step: two PDF cards.**
   - **"PDF for reading"**: "A copy to read on screen or share." It is today's PDF, renamed.
   - **"PDF for a paperback"**: "The inside pages for a printed book (KDP and similar). Upload the cover separately."
     - A **Trim size** list, using the labels from `PRINT_TRIM_SIZES`: "5 × 8 in" … "8.5 × 11 in", "A5 (5.83 × 8.27 in)".
     - A hint: "Pick a size your print service offers for your ink."
     - **Export paperback PDF…** opens the Save dialog with a suggested name such as `Little Krishna's Wisdom (paperback 5.5x8.5).pdf`.

3. **Result line after a paperback export**, in plain language. For example:
   - "Saved the paperback PDF: 69 pages, 5.5 × 8.5 in. Upload your cover separately."
   - **Pictures** (Slice 2 results, grouped instead of one line each):
     - all 300 dpi or more: nothing more;
     - only quiet notes: "21 pictures print at 220–241 dpi. They should look fine; 300 dpi is ideal.";
     - any warnings: "2 pictures may print blurry: “Story 3”, “Story 7”. Use larger pictures (at least 300 dpi) for sharp print.";
     - unchecked: "Picture sharpness could not be checked for this book."
   - **Too long:** the page-limit message, as an error.

4. **Remember the trim per book, on this computer** (ADR-0042 §6).
   - `paperbackTrimStore.ts` is a small port over `localStorage`, keyed by the book's project id. Every read and write is wrapped in try/catch, so a missing or blocked storage only means no memory.
   - A book with no remembered size starts at **5.5 × 8.5 in** (see §6). An unsaved book is not remembered.
   - Nothing is written to the Book or the project package.

5. **Tests:**
   - coordinator and publisher pass-through, with a fake publisher;
   - reading export unchanged;
   - the controller's paperback message for each picture case and for the page limit;
   - the trim store, including blocked storage;
   - the panel's source shape: both cards, the trim list, test ids;
   - all new text checked for plain language and internal terms.
   - An end-to-end test through the real coordinator with the Typst runtime, where present: a paperback export of an English and a Kannada book gives the right page size, page count, and picture message.

## 2a. Implementation notes

- **The webview can't load the engine's Node code.** The coordinator and the Publish step also run in the app's webview, where `@openbook/pdf`'s main entry (Typst runner, `node:zlib`) can't load. Two changes follow:
  - the trim list and profile types come from a new browser-safe subpath, `@openbook/pdf/print-profile`, which has no imports;
  - the page count is a short page-object count in the coordinator (`countPdfPages`), not the Slice 2 reader.
- **The page-limit message survives to the screen.** The coordinator wraps compiler errors as `RENDERER_COMPILER_FAILED`. For a paperback export, the controller recognises the page-limit text and reports `PRINT_PAGE_LIMIT_EXCEEDED`, which the author-message table maps to the plain sentence.
- **When the size is remembered.** It is saved after a **successful** paperback export, keyed by the project id. A book changing in the panel reloads its own size.

## 3. Explicit exclusions

- Cover wraps, bleed, hardcover, running headers
- Padding a book to a page minimum (e.g. KDP Standard colour's 72 pages)
- Remembering anything in the project package or across computers
- Changing the EPUB or HTML cards
- Any Book Model, engine-layout, dependency, font, or Tauri permission change

## 4. Acceptance criteria

- The Publish step shows "PDF for reading" and "PDF for a paperback" with the trim list. A paperback export saves a PDF at the chosen size, with numbers, mirrored margins, and no cover page (Slice 1 behaviour), through the packaged-runtime path.
- The result line shows the page count, the trim, the cover reminder, and the grouped picture summary. The page limit shows its plain message.
- The trim is remembered per book after a paperback export, and is restored when the book is opened again on this computer. Blocked storage never breaks export.
- The reading PDF export is byte-identical to `main`.
- **Real-book check** (local, through the built coordinator; nothing committed): the maintainer's book exported at 5.5 × 8.5 in gives 69 pages, and the summary reads "21 pictures print at 220–241 dpi…" (from Slice 2's results).
- **Running app (browser pane):** both cards, the trim list, the remembered choice after reload, and the hint text. The browser preview has no Typst, so the export itself is checked through the coordinator test.
- Desktop `npm test`, the app build, the full repository `npm test`, and CI pass. The diff stays within Slice 3.

## 4a. Results

- **Tests:** desktop `npm test` has 552 passing and none skipped. They cover:
  - the summary in each picture case;
  - the remembered size, including blocked storage and unsaved books;
  - the profile passed through the export path;
  - the controller's paperback file name and message, and the reading PDF unchanged;
  - the page-limit message reaching the author;
  - the panel's shape and plain wording;
  - end to end through the real coordinator and the desktop PDF publisher with Typst, for an English and a Kannada book. The reading PDF stays A5 with no picture notes. The paperback is 5.5 × 8.5 in on every page, has the right page count, and warns about the low-resolution picture by chapter.
- **Real book** (local, through the app's own PDF publisher): 69 pages, all 5.5 × 8.5 in. The summary reads "Saved the paperback PDF: 69 pages, 5.5 × 8.5 in. Upload your cover separately. 21 pictures print at 220–241 dpi. They should look fine; 300 dpi is ideal." The reading PDF from the same path has no picture notes.
- **Running app** (browser pane, new book, Publish step):
  - the cards are EPUB ebook, PDF for reading, Web page, and PDF for a paperback;
  - the trim list shows all eight sizes and starts at 5.5 × 8.5 in;
  - the hint is shown;
  - the export buttons stay disabled until the book is checked, as before;
  - no console errors.

  The browser preview has no Typst, so the export itself was checked through the tests above.

## 5. Expected files

- `packages/pdf/src/print-image-check.ts` (`pdfPageCount`), `index.ts`
- `apps/desktop/src/domain/desktopStudioCoordinator.ts` (options, `pageCount`), `domain/publishingNodeHost.ts`
- `apps/desktop/src/workflow/domain/exportHostAdapter.ts`, `exportSaveHostAdapter.ts` (profile, suggested name)
- `apps/desktop/src/host/desktopExportController.ts` (paperback message)
- `apps/desktop/src/workflow/domain/paperbackTrimStore.ts` (new), `apps/desktop/src/ui/ExportPanel.tsx`, `PublishStep.tsx`, `App.css`
- Tests beside each, added to the desktop `test` script
- Status docs: this proposal, a `docs/conversations/` record, `docs/IMPLEMENTATION-BACKLOG.md`, `docs/PRINT-READY-PDF-SELECTION.md`, `docs/decisions/ARCHITECTURE-DECISION-INDEX.md`, `PROJECT-CONTEXT.md`, `docs/README.md`

## 6. Decision

**Decided 2026-12-01 by the maintainer: "5.5 × 8.5 in."** The options considered:


**Which trim size should a book start with, before any is remembered?**

- **Recommended: 6 × 9 in.** It is KDP's default and the most common paperback size, and every print service offers it. Your own book picks 5.5 × 8.5 once, and the app remembers that.
- **Chosen — alternative: 5.5 × 8.5 in.** It suits shorter books and children's story collections like yours, but it is a less common default for other authors.
