# Conversation Record — ADR-0042 Slice 3: paperback PDF in the Export step

- **Date:** 2026-12-01
- **Participants:** Maintainer + coding agent
- **Topic:** Making the paperback PDF reachable from the Publish step
- **Related:** `docs/adr/0042-print-ready-paperback-pdf-architecture.md` §2.3, §6; `docs/adr-0042-slice-3-export-step.md`

## Context

Slices 1–2 (PRs #211, #213) added the print profile and the picture check to the PDF engine. The Slice 3 proposal asked which trim size a book should start with; the maintainer chose "5.5 × 8.5 in". During this slice the maintainer also asked for "✨ What We Learned" lesson-box titles. Preview copies of the KDP ebook and paperback were made outside the repository, and the maintainer chose to keep the sparkle. No code change was needed: box titles are free text since ADR-0041.

## Decisions

1. **Publish step.** It offers "PDF for reading" (today's PDF) and "PDF for a paperback", which has a trim list from `PRINT_TRIM_SIZES` and a hint to check the print service's sizes.
2. **The desktop PDF publisher** (packaged-runtime path) passes the profile, maps the page limit to its plain message, and runs the picture check for paperbacks. `PdfExportResult` gains `pageCount` and `profile`.
3. **Browser-safe code for the webview.** The trim list and profile types load from `@openbook/pdf/print-profile`, and pages are counted in the coordinator.
4. **The result line** gives pages, size, the cover reminder, and the picture notes grouped into one line.
5. **The trim size** is remembered per book (project id) on this computer, after a successful paperback export. A book starts at 5.5 × 8.5 in.
6. No Book Model, package, layout, dependency, or Tauri permission change. The reading PDF is unchanged.
7. **Process:** Draft PR → CI/DCO → merge only on the maintainer's authorization.

## Outcomes

- Branch `feat/adr-0042-slice-3-export-step`.
- Merged as PR #215 (merge commit `88b95dd`) on 2026-12-01 after the maintainer authorized the merge; all four checks passed.
- Desktop: 552 tests pass, including the end-to-end paperback export with Typst in English and Kannada.
- **Real book:** 69 pages at 5.5 × 8.5 in; "21 pictures print at 220–241 dpi. They should look fine; 300 dpi is ideal."
- **Running app:** the four export cards, and the trim list starting at 5.5 × 8.5 in.
