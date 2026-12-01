# OpenBook Studio — Project Context

- **Project:** OpenBook Studio
- **Maintainer:** SanMitra Tech Solutions
- **License:** Apache-2.0
- **Repository:** https://github.com/jayamurli1954/openbook
- **Purpose:** Open-source, one-stop platform to write, design, typeset, validate and publish books.
- **Core principle:** Tell us your story. We'll guide you to a finished book.

## Source of truth

The GitHub repository is the authoritative project memory. Important decisions made in conversations must be promoted into repository documentation according to `docs/governance/CONVERSATION-TO-KNOWLEDGE-POLICY.md`.

## Product philosophy

- One canonical Book Model is the single source of truth.
- EPUB is a publishing output, not the internal authoring format.
- AI assists authors and designers but does not become the authority for publishing correctness.
- Deterministic publishing engines and validators control output correctness.
- Local-first desktop operation is preferred for the core product.
- Beginner Mode and Expert Mode should coexist.
- The product should never leave an author wondering what to do next.
- Accessibility and multilingual publishing are first-class requirements.
- Integrate mature open-source components where appropriate; do not unnecessarily merge or fork them.

## Canonical Book Model

The Book Model represents:

- metadata
- front matter
- manuscript chapters/sections
- back matter
- assets
- design/theme
- publishing configuration

It must remain independent of EPUB OPF/manifest/spine structures and independent of any particular PDF renderer.

## Preferred technology direction

- Desktop shell: Tauri **2.11.5** (Frozen baseline, ADR-0007); `@tauri-apps/api` **2.11.1**, CLI **2.11.4**
- Primary product language: TypeScript **5.9.3** (Frozen baseline, ADR-0007)
- UI: React **19.2.8** / `react-dom` **19.2.8** (Frozen baseline, ADR-0007)
- Semantic editor: Tiptap/ProseMirror **3.31.3** OSS pins Frozen (ADR-0008)
- Local database: SQLite via `tauri-plugin-sql` **2.4.1** (`sqlite`) — persistence infrastructure only; **not** the Book Model (ADR-0007)
- Native/system layer: Rust selectively (within Tauri)
- Local AI: Ollama (intent only; not an MVP dependency; not authorized)
- Cloud AI: optional
- EPUB generation: OpenBook TypeScript engine (`@openbook/epub`, ADR-0009/0010)
- HTML generation: OpenBook semantic HTML/CSS engine (`@openbook/html`, ADR-0011)
- PDF: Typst **v0.15.1** production renderer (`@openbook/pdf`, ADR-0013)
- EPUB validation: official EPUBCheck 5.3.0 with bundled Temurin 21 / `jlink` runtime (ADR-0005, ADR-0012)

## Publishing architecture

```text
Book Model
   |
   +--> EPUB Engine ------> EPUB 3.3
   +--> HTML Engine ------> Semantic HTML/CSS
   +--> PDF Renderer -----> Print/PDF output
   +--> Validator --------> Conformance/health reports
```

EPUBCheck is the authoritative EPUB conformance validator. OpenBook should not replace it with an unofficial JS/WASM port merely for convenience.

Preferred EPUBCheck desktop strategy (ADR-0005, Accepted; runtime versions not Frozen):

```text
Tauri/Rust ValidatorService
        |
        +--> isolated subprocess
                 |
                 +--> bundled Java runtime
                 +--> official EPUBCheck
```

No user-installed Java should be required. `jlink` should be evaluated to minimize the bundled runtime.

## Current architectural decisions

- Apache-2.0 adopted for OpenBook core (ADR-0003).
- DCO 1.1 is the contribution sign-off mechanism (ADR-0024). Code of Conduct: ADR-0026. Security disclosure: ADR-0027 / `SECURITY.md`.
- Book Model remains canonical (ADR-0006). Tiptap JSON is never persisted.
- Publishing engines for EPUB, HTML, and Typst PDF are implemented (Gates 1–6). Gate 9 export UI and native Save As are implemented (ADR-0030).
- ADR-0028 established the release/compliance evidence layer; Gate 5/6 runtimes, Gate 6 fonts, desktop-path npm closure, and Tauri/Cargo crate closure are populated under evidence ops.
- ADR-0029 Slices 1–6 are implemented (filesystem project package). ADR-0031 Slices 1–5 are implemented (autosave / crash recovery over the package Save boundary).
- ADR-0032 accepts Gate 10 desktop packaging / release readiness (packaged-resource locator; Windows-first bundle of Gate 5/6 runtimes). Slices 1–5 are done on main (PRs #104–#108).
- **`FOUNDATION-READY` is declared** (2026-09-24) — see `docs/FOUNDATION-READY-DETERMINATION.md`. Gate 10 packaging reports still keep `foundationReady: false` by design.
- ADR-0033 accepts Phase 1 Book Wizard / Guided Start architecture; Slices 1–5 are done on main (PRs #117–#121) — see `docs/adr-0033-closure-reconciliation.md`.
- ADR-0034 accepts Phase 1 Writing Studio architecture; Slices 1–5 are done on main (PRs #124–#126, #128, #129) — see `docs/adr-0034-closure-reconciliation.md`.
- ADR-0035 accepts Phase 1 Structure Studio architecture; Slices 1–5 are done on main (PRs #132–#136) — see `docs/adr-0035-closure-reconciliation.md`.
- ADR-0036 accepts Phase 1 Design Studio architecture; Slices 1–3 are done on main (PRs #139–#140, #142) — see `docs/adr-0036-closure-reconciliation.md`.
- ADR-0037 accepts Phase 1 Metadata Wizard architecture; Slices 1–3 are done on main (PRs #147, #149, #151) — see `docs/adr-0037-closure-reconciliation.md`.
- ADR-0038 accepts Phase 1 Cover Wizard architecture (image cover), with an optional `publishing.coverAssetId` Book Model field; Slice 1 (cover model and contract) is done (PR #163); Slice 2 (image checks) is done (PR #177); Slice 3 (Cover Wizard chrome) is done (PR #179); Slice 4 (EPUB cover) is done (PR #181); Slice 5 (HTML and PDF cover) is done (PR #183); Slice 6 (hardening and closure) is done (PR #185); ADR-0038 is closed — see `docs/adr-0038-closure-reconciliation.md`.
- ADR-0039 accepts the Phase 1 studio shell and guided UX (start screen, six-step book studio, one outline, Guide panel with help at every step); presentation only; Slices 1–5 are done (PRs #155–#159; Slice 4 amended ADR-0022 so the book can be re-checked after PREVIEW); Slices 5–6 (Guide panel, start screen) are done (PRs #159, #160); Slice 7 (hardening) closes ADR-0039 — see `docs/adr-0039-closure-reconciliation.md`. ADR-0038 Cover Wizard is unblocked.
- ADR-0040 accepts Word `.docx` import with embedded images (in-house OOXML reader over the already-shipped `fflate`; amends the ADR-0015 binary-format deferral and the ADR-0020 format firewall for `.docx` only; no Book Model change); accepted in PR #164; Slice 1 (container reader and limits) is done (PR #166) — see `docs/adr-0040-slice-1-docx-container.md`; Slice 2 (text and structure) is done (PR #168) — see `docs/adr-0040-slice-2-docx-text-structure.md`; Slice 3 (pictures) is done (PR #170) — see `docs/adr-0040-slice-3-docx-pictures.md`; Slice 4 (desktop import surface) is done (PR #172) — see `docs/adr-0040-slice-4-docx-import-ui.md`; Slice 5 (hardening and closure) is done (PR #174); ADR-0040 is closed — see `docs/adr-0040-closure-reconciliation.md`.
- ADR-0041 (accepted, PR #192; Slice 1 done, PR #196; Book Model now version 2; Slice 2 done, PR #198; Slice 3 done, PR #202; Slice 4 done, PR #204; Slice 5 done, PR #206; closed — see `docs/adr-0041-closure-reconciliation.md`) adds a semantic callout block shown as a framed lesson box in EPUB, HTML, and PDF, with Write-step controls and a book-wide "turn labelled paragraphs into lesson boxes" action — see `docs/PHASE-1-LESSON-BOX-SELECTION.md`.
- ADR-0042 (accepted, PR #209) adds a "PDF for a paperback" choice: a print profile in the PDF engine (trim size, mirrored margins, page numbers, no cover page), a picture-resolution check, and the page count after export; the trim choice is remembered per book on this computer; no Book Model change; Slice 1 (engine print profile) done, PR #211; Slice 2 (picture check) done, PR #213; Slice 3 (Export step) done, PR #215; Slice 4 done, PR #217; closed — see `docs/adr-0042-closure-reconciliation.md` — see `docs/PRINT-READY-PDF-SELECTION.md`.

See `docs/decisions/ARCHITECTURE-DECISION-INDEX.md` and `docs/adr/`.

## DTP direction

DTP is first-class, not an afterthought. Requirements include page geometry, margins, bleed, gutter, columns, master pages, facing pages, headers/footers, page numbering, typography, styles, image placement, tables, captions, front/main/back matter, TOC, cross references and professional preflight controls. Beginner and Expert modes should expose different levels of complexity.

## Governance

Significant architecture, technology, licensing, security, publishing, product and governance decisions must be recorded in GitHub. Chat is the workshop; GitHub is the project memory and source of truth.

AI coding agents should read this file and the relevant ADRs before making material changes. Frozen decisions must not be silently overridden.

## Current known pending decisions

Required next product capabilities (must not be dropped — see `docs/IMPLEMENTATION-BACKLOG.md`):

- Export UI and native Save As — **done** (Gate 9 / ADR-0030)
- Filesystem project package — **done** (ADR-0029 Slices 1–6)
- Autosave and crash recovery — **done** sequencing (ADR-0031 Slices 1–5)
- Packaging / release readiness — **Done** (Gate 10 / ADR-0032 Slices 1–5)
- **`FOUNDATION-READY` / `FOUNDATION-GOVERNANCE-READY` — declared** (2026-09-24; `docs/FOUNDATION-READY-DETERMINATION.md`)
- Foundation readiness evidence ops — **complete** through Slice 5 (PRs #110–#114)
- Bundled-font redistribution evidence — Gate 6 four Noto fonts **confirmed / conditional**; additional fonts still require the same process

Other pending items:

- Exact Temurin patch/build, SHA-256, and per-platform smoke-tested images (Temurin 21 LTS family and `jlink` default Accepted in ADR-0012; inventory pins exist; Gate 10 Windows packaging done)
- Phase 1 Book Wizard / Guided Start — **ADR-0033 Accepted**; Slices 1–5 **done** (PRs #117–#121) — see `docs/adr-0033-closure-reconciliation.md`
- Phase 1 Writing Studio — **ADR-0034 Accepted**; Slices 1–5 **done** (PRs #124–#126, #128, #129) — see `docs/adr-0034-closure-reconciliation.md`
- Phase 1 Structure Studio — **ADR-0035 Accepted**; Slices 1–5 **done** (PRs #132–#136) — see `docs/adr-0035-closure-reconciliation.md`
- Phase 1 Design Studio — **ADR-0036 Accepted**; Slices 1–3 **done** (PRs #139–#140, #142) — see `docs/adr-0036-closure-reconciliation.md`
- Phase 1 Metadata Wizard — **ADR-0037 Accepted** (PR #144); Slices 1–3 **done** (PRs #147, #149, #151) — see `docs/adr-0037-closure-reconciliation.md`
- Phase 1 Cover Wizard (image cover) — **ADR-0038 Accepted** (PR #153); Slice 1 done (PR #163); Slice 2 done (PR #177); Slice 3 done (PR #179); Slice 4 done (PR #181); Slice 5 done (PR #183); Slice 6 done (PR #185); closed — see `docs/PHASE-1-COVER-WIZARD-SELECTION.md`
- Phase 1 Studio Shell & Guided UX — **ADR-0039 Accepted** (PR #154); Slices 1–7 done; closed (`docs/adr-0039-closure-reconciliation.md`) — see `docs/PHASE-1-STUDIO-SHELL-UX-SELECTION.md`
- Phase 1 Word (.docx) import with images — **ADR-0040 Accepted** (PR #164); Slices 1–5 done (PRs #166, #168, #170, #172, #174); closed; §4.3 front-matter title variants (“Preface for Parents”) added in PR #189 — see `docs/PHASE-1-DOCX-IMPORT-SELECTION.md`
- Optional: code signing / multi-OS production packaging (explicitly **not** required for Phase 0; see determination §4)
- AI/Ollama and DTP/page layout (future; must not displace the next Phase 1 domain selection)

## Important existing documents

- `docs/decisions/ARCHITECTURE-DECISION-INDEX.md`
- `docs/IMPLEMENTATION-BACKLOG.md`
- `docs/FOUNDATION-READINESS-REPORT.md` (historical audit; not the current snapshot)
- `docs/FOUNDATION-READINESS-CLOSURE-AND-NEXT-ARCHITECTURE.md` (2026-09-16 ADR-0028 selection)
- `docs/FOUNDATION-READY-DETERMINATION.md` (current Phase 0 gate declaration)
- `docs/PHASE-1-NEXT-DOMAIN-SELECTION.md` (selected Phase 1 first domain; Book Wizard slices complete)
- `docs/PHASE-1-WRITING-STUDIO-SELECTION.md` (selected Phase 1 Writing Studio domain)
- `docs/PHASE-1-STRUCTURE-STUDIO-SELECTION.md` (selected Phase 1 Structure Studio domain)
- `docs/adr/0033-phase-1-book-wizard-guided-start-architecture.md`
- `docs/adr/0034-phase-1-writing-studio-architecture.md`
- `docs/adr/0035-phase-1-structure-studio-architecture.md`
- `docs/PHASE-1-DESIGN-STUDIO-SELECTION.md` (Design Studio closed; ADR-0036)
- `docs/PHASE-1-METADATA-WIZARD-SELECTION.md` (selected Phase 1 Metadata Wizard domain)
- `docs/adr/0036-phase-1-design-studio-architecture.md`
- `docs/adr/0037-phase-1-metadata-wizard-architecture.md`
- `docs/adr-0037-closure-reconciliation.md` (ADR-0037 Slices 1–3 closure)
- `docs/PHASE-1-COVER-WIZARD-SELECTION.md` (selected Phase 1 Cover Wizard domain)
- `docs/adr/0038-phase-1-cover-wizard-architecture.md`
- `docs/PHASE-1-STUDIO-SHELL-UX-SELECTION.md` (selected Phase 1 studio shell and guided UX)
- `docs/adr/0039-phase-1-studio-shell-and-guided-ux-architecture.md`
- `docs/adr-0039-closure-reconciliation.md` (ADR-0039 Slices 1–7 closure)
- `docs/PHASE-1-DOCX-IMPORT-SELECTION.md` (selected Word .docx import domain)
- `docs/adr/0040-docx-import-architecture.md`
- `docs/adr-0040-slice-1-docx-container.md` (ADR-0040 Slice 1 record)
- `docs/adr-0040-slice-2-docx-text-structure.md` (ADR-0040 Slice 2 record)
- `docs/adr-0040-slice-3-docx-pictures.md` (ADR-0040 Slice 3 record)
- `docs/adr-0040-slice-4-docx-import-ui.md` (ADR-0040 Slice 4 record)
- `docs/adr-0040-slice-5-hardening.md` (ADR-0040 Slice 5 record)
- `docs/adr-0040-closure-reconciliation.md` (ADR-0040 Slices 1–5 closure)
- `docs/adr-0040-front-matter-title-variants.md` (ADR-0040 §4.3 follow-up record, PR #189)
- `docs/book-test-fixes-proposal.md` (fixes found testing the maintainer's book: PDF fonts, Word line breaks, picture-size warning; PR #200)
- `docs/PHASE-1-LESSON-BOX-SELECTION.md` (selected Phase 1 lesson box domain)
- `docs/adr/0041-lesson-box-callout-block-architecture.md`
- `docs/adr-0036-closure-reconciliation.md` (ADR-0036 Slices 1–3 closure)
- `docs/adr-0033-closure-reconciliation.md` (ADR-0033 Slices 1–5 closure)
- `docs/FOUNDATION-READINESS-POST-GATE-10-CLOSURE.md` (historical post–Gate 10 bridge; superseded for Phase 0 outcome)
- `docs/FOUNDATION-READINESS-EVIDENCE-OPS-SELECTION.md` (evidence ops path; Slices 1–5 complete)
- `docs/release-compliance/evidence-inventory.json` (Slices 1–5 population)
- `docs/release-compliance/FONT-CLEARANCE-DISPOSITIONS.md` (Slice 2 Gate 6 font clearance)
- `docs/release-compliance/NPM-PRODUCTION-INVENTORY-SLICE-3.md` (Slice 3 direct npm method)
- `docs/release-compliance/NPM-TRANSITIVE-PRODUCTION-INVENTORY-SLICE-4.md` (Slice 4 npm closure)
- `docs/release-compliance/npm-production-closure-inventory.json` (Slice 4 machine-readable closure)
- `docs/release-compliance/CARGO-PRODUCTION-INVENTORY-SLICE-5.md` (Slice 5 Cargo method)
- `docs/release-compliance/cargo-production-closure-inventory.json` (Slice 5 machine-readable closure)
- `docs/governance/CONVERSATION-TO-KNOWLEDGE-POLICY.md`
- `SECURITY.md`
- `CODE_OF_CONDUCT.md`
