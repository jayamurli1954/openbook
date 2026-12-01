# OpenBook Architecture & Decision Index

- **Status:** Active
- **Last updated:** 2026-09-24

This index is the navigation point for durable OpenBook decisions. Individual ADRs remain authoritative for their specific subjects.

Numbering: files are `docs/adr/NNNN-slug.md`. **ADR-0001 was never issued on `main`.** Do not reuse 0001. A parallel branch/PR used `docs/adr/0001` for a Book Model skeleton; that file is not canonical here.

| ID | Decision | Status | Area | Date |
|---|---|---|---|---|
| ADR-0001 | *(not issued on `main`)* | — | Process | — |
| ADR-0002 | Third-party reference and licensing boundary | Accepted | Licensing / Documentation | 2026-09-03 |
| ADR-0003 | Apache-2.0 license and contributor protection | Accepted | Licensing / Governance | 2026-09-03 |
| ADR-0004 | Publishing engine technology architecture | Accepted direction; renderer bake-off pending | Publishing / Architecture | 2026-09-03 |
| ADR-0005 | EPUBCheck bundling, Java runtime isolation and compliance | Accepted; runtime version/`jlink` not Frozen | EPUB / Runtime / Compliance | 2026-09-03 |
| ADR-0006 | Book Model executable specification and tests (no UI) | Accepted | Book Model / Foundation | 2026-09-03 |
| ADR-0007 | Desktop foundation technology baseline and freeze-lift | Accepted; Tauri/React/TypeScript/SQLite versions Frozen; next-PR shell scaffold authorized | Desktop / Foundation | 2026-09-07 |
| ADR-0008 | Editor technology evaluation and decision (Tiptap/ProseMirror) | Accepted; OSS Tiptap package versions Frozen; editor implementation not authorized by this ADR alone | Editor / Authoring | 2026-09-07 |
| ADR-0009 | EPUB 3.3 engine architecture and publishing boundary | Accepted; implementation gated for follow-up slice | Publishing / EPUB | 2026-09-07 |
| ADR-0010 | EPUB 3.3 asset & resource packaging architecture (Gate 3) | Accepted; implementation requires separate explicit authorization | Publishing / EPUB | 2026-09-07 |
| ADR-0011 | HTML publishing engine architecture (Gate 4) | Accepted; implementation requires separate explicit authorization (already granted) | Publishing / HTML | 2026-09-08 |
| ADR-0012 | Production EPUBCheck runtime & packaging architecture (Gate 5) | Accepted; implementation requires separate explicit authorization | EPUB / Runtime / Compliance | 2026-09-08 |
| ADR-0013 | PDF publishing engine architecture and Typst renderer selection (Gate 6) | Accepted; implementation requires separate explicit authorization; §6 font order and italic/emoji fonts added (PR #200) | Publishing / PDF | 2026-09-08 |
| ADR-0014 | End-to-End Book Production Workflow Architecture (Gate 7) | Accepted; implementation requires separate explicit authorization | Workflow / Architecture | 2026-09-08 |
| ADR-0015 | Import and Ingestion Foundation Architecture (Gate 7 Slice 2) | Accepted; implementation requires separate explicit authorization | Import / Ingestion / Architecture | 2026-09-08 |
| ADR-0016 | Book Structure and Authoring Foundation Architecture (Gate 7 Slice 3) | Accepted; implementation requires separate explicit authorization | Structure / Authoring / Architecture | 2026-09-08 |
| ADR-0017 | Asset Management Foundation Architecture (Gate 7 Slice 4) | Accepted; implementation requires separate explicit authorization | Assets / Architecture | 2026-09-09 |
| ADR-0018 | Book Doctor Validation Coordinator Architecture (Gate 7 Slice 5) | Accepted; implementation requires separate explicit authorization | Validation / Book Doctor | 2026-09-09 |
| ADR-0019 | Desktop Studio Integration Architecture (Gate 8) | Accepted; Slices 1–5 implemented | Desktop / Workflow / Architecture | 2026-09-11 |
| ADR-0020 | Desktop Import & Ingestion Surface Architecture (Gate 8 Slice 2) | Accepted; Slice 2 implemented | Desktop / Import / Architecture | 2026-09-11 |
| ADR-0021 | Desktop Asset Management & Media Boundary Architecture (Gate 8 Slice 3) | Accepted; Slice 3 implemented | Desktop / Assets / Architecture | 2026-09-15 |
| ADR-0022 | Desktop Studio Book Doctor Validation Integration Architecture (Gate 8 Slice 4) | Accepted; Slice 4 implemented; amended 2026-10-15 (book check from VALIDATION onward) | Desktop / Validation / Architecture | 2026-09-15 |
| ADR-0023 | Desktop Studio Publishing & Export Integration Architecture (Gate 8 Slice 5) | Accepted; Slice 5 implemented | Desktop / Publishing / Architecture | 2026-09-15 |
| ADR-0024 | Developer Certificate of Origin 1.1 contribution sign-off | Accepted | Governance / Licensing / Contributor Readiness | 2026-09-15 |
| ADR-0025 | Project Stewardship & Maintainer Governance | Accepted | Governance / Contributor Readiness | 2026-09-15 |
| ADR-0026 | Code of Conduct Governance | Accepted | Governance / Contributor Readiness | 2026-09-15 |
| ADR-0027 | Security Disclosure and Vulnerability Response Governance | Accepted; implementation completed on `main` via PR #64 | Governance / Security / Contributor Readiness | 2026-09-15 |
| ADR-0028 | Release & Compliance Architecture | Accepted; five implementation slices complete and reconciled | Release / Compliance | 2026-09-16 |
| ADR-0029 | Project Package & Filesystem Persistence Architecture | Accepted | Project Persistence / Filesystem / Desktop | 2026-09-16 |
| ADR-0030 | Gate 9 — Export UI & Native Save As Architecture | Accepted; Slices 1–5 implemented (Gate 9 closed) | Desktop / Export / Native Filesystem Boundary | 2026-09-18 |
| ADR-0031 | Autosave & Crash Recovery Architecture | Accepted; Slices 1–5 implemented (sequencing closed) | Desktop / Project persistence / Session durability | 2026-09-19 |
| ADR-0032 | Gate 10 — Desktop Packaging & Release Readiness Architecture | Accepted; Slices 1–5 done | Desktop / Packaging / Release Readiness | 2026-09-22 |
| ADR-0033 | Phase 1 — Book Wizard / Guided Start Architecture | Accepted; Slices 1–5 implemented | Desktop / Phase 1 MVP / Guided Start | 2026-09-24 |
| ADR-0034 | Phase 1 — Writing Studio Architecture | Accepted; Slices 1–5 implemented (sequencing closed) | Desktop / Phase 1 MVP / Writing Studio | 2026-09-24 |
| ADR-0035 | Phase 1 — Structure Studio Architecture | Accepted; Slices 1–5 implemented (sequencing closed) | Desktop / Phase 1 MVP / Structure Studio | 2026-09-27 |
| ADR-0036 | Phase 1 — Design Studio Architecture | Accepted; Slices 1–3 implemented (sequencing closed) | Desktop / Phase 1 MVP / Design Studio | 2026-09-28 |
| ADR-0037 | Phase 1 — Metadata Wizard Architecture | Accepted; Slices 1–3 implemented (sequencing closed) | Desktop / Phase 1 MVP / Metadata Wizard | 2026-10-03 |
| ADR-0038 | Phase 1 — Cover Wizard Architecture (Image Cover) | Accepted; Slices 1–6 done (PRs #163, #177, #179, #181, #183, #185); closed | Book Model / Publishing / Desktop / Cover Wizard | 2026-10-14 |
| ADR-0039 | Phase 1 — Studio Shell & Guided UX Architecture | Accepted; Slices 1–7 implemented (sequencing closed) | Desktop / Product Surface / UX | 2026-10-14 |
| ADR-0040 | Word (.docx) Import Architecture | Accepted; Slices 1–5 implemented (sequencing closed); §4.3 title variants added (PR #189); §4.5 line breaks changed (PR #200) | Import / Assets / Desktop / Security | 2026-10-28 |
| ADR-0041 | Lesson Box (Callout Block) Architecture | Accepted; Slices 1–5 done (PRs #196, #198, #202, #204, #206); sequencing closed | Book Model / Authoring / Writing Studio / Publishing | 2026-10-29 |
| ADR-0042 | Print-Ready Paperback PDF Architecture | Accepted (PR #209); Slices 1–3 done (PRs #211, #213, #215); Slice 4 (closure) authorized | PDF Publishing / Desktop Export | 2026-11-05 |

**Accepted is not Frozen.** Frozen means implementation must follow that decision unless a new ADR replaces it. ADR-0007 freezes exact Tauri **2.11.5**, React **19.2.8**, TypeScript **5.9.3**, and `tauri-plugin-sql` **2.4.1** (`sqlite`) for the desktop baseline. ADR-0008 freezes the open-source Tiptap/ProseMirror package pins for the authoring surface. ADR-0009 accepts the EPUB 3.3 engine architecture and Book Model mapping boundary, gating implementation for a follow-up freeze-lift. ADR-0010 accepts the EPUB 3.3 asset & resource packaging architecture (Gate 3), with implementation requiring a separate explicit authorization. ADR-0011 accepts the HTML publishing engine architecture (Gate 4), with implementation requiring a separate explicit authorization (already granted for Gate 4). ADR-0012 accepts the production EPUBCheck 5.3.0 / Temurin 21 LTS family / `jlink` packaging architecture (Gate 5); exact Temurin patch/build and SHA-256 are recorded when implementation is authorized. ADR-0013 accepts the PDF publishing engine architecture and selects **Typst v0.15.1** as the production PDF publishing renderer (Gate 6), with implementation requiring separate explicit authorization. ADR-0014 accepts the end-to-end book production workflow architecture (Gate 7) establishing the canonical domain model vs. persistence vs. workflow state boundaries, strict downstream read-only projections, and the Book Doctor validation coordinator, with implementation requiring a separate explicit authorization. ADR-0015 accepts the import and ingestion foundation architecture (Gate 7 Slice 2) establishing the Markdown and plain text conversion boundary into canonical Book Model, deterministic ID invariants, publishedAt rules, and workflow integration, with implementation requiring a separate explicit authorization. ADR-0016 accepts the book structure and authoring foundation architecture (Gate 7 Slice 3) establishing in-memory session coordination, discrete structural operations, block-level authoring boundaries, deterministic ID invariants, and reference isolation, with implementation requiring a separate explicit authorization. ADR-0017 accepts the asset management foundation architecture (Gate 7 Slice 4) establishing SHA-256 content-addressed storage, deterministic `AssetRef.id` synthesis, SVG reject-only security, configurable per-class size limits, audit severities, and `AssetResolver` compatibility without mutating the canonical Book, with implementation requiring a separate explicit authorization. ADR-0018 accepts the Book Doctor validation coordinator architecture (Gate 7 Slice 5) establishing `BookValidationReport` aggregation (distinct from Gate 5 `ValidationReport`), deterministic severity/source mapping, accessibility-as-future, and a book-model-only dependency boundary that explicitly prohibits `@openbook/pdf`, with implementation requiring a separate explicit authorization. ADR-0019 accepts the Desktop Studio Integration Architecture (Gate 8) establishing the `DesktopStudioCoordinator` pattern, retiring the prototype `EditorBookSession`, enforcing section-level Tiptap synchronization with atomic rollback, separating content-addressed asset storage from SQLite, and isolating heavy subprocess execution behind async workflow job states; Slices 1–5 are authorized and implemented. ADR-0020 accepts the Desktop Import & Ingestion Surface Architecture (Gate 8 Slice 2) establishing the `@openbook/importer` integration into `DesktopStudioCoordinator`, pre-decoded Unicode input boundaries, heading-based chapter splitting, frontmatter parsing without synthetic metadata, IMPORT workflow stage job tracking, and atomic rollback without silent persistence; Slice 2 is implemented. ADR-0021 accepts the Desktop Asset Management & Media Boundary Architecture (Gate 8 Slice 3) establishing injectable content-addressed asset storage, granular authoring/assets permissions, explicit persistence, reject-only SVG handling, atomic image-block insertion, and the no-binary-in-SQLite boundary; Slice 3 is implemented. ADR-0022 accepts the Desktop Studio Book Doctor Validation Integration Architecture (Gate 8 Slice 4) establishing `ValidationCoordinator` injection, `VALIDATION` stage execution, ephemeral `BookValidationReport` caching, hard cache invalidation on mutation, and `PREVIEW` transition gating enforced via `DesktopStudioCoordinator` policy (not by `@openbook/workflow` or `@openbook/book-doctor`); Slice 4 is implemented. ADR-0023 accepts the Desktop Studio Publishing & Export Integration Architecture (Gate 8 Slice 5) establishing EPUB 3.3, HTML, and Typst PDF export orchestration, two-phase validation gating (Phase 1 domain pre-check, Phase 2 post-generation verification), mandatory EPUBCheck in PUBLISH, fast preview in PREVIEW, tripartite determinism, sealed runtime boundaries, and in-memory export results; Slice 5 is implemented. ADR-0024 accepts DCO 1.1 contribution sign-off as the project contribution mechanism, with enforcement implemented through repository CI/branch-protection controls. ADR-0025 accepts project stewardship and maintainer governance as documented repository governance policy. ADR-0026 accepts Code of Conduct governance as documented repository governance policy. ADR-0027 accepts private security disclosure and vulnerability response governance; its operational implementation is now complete on `main` through PR #64, including root `SECURITY.md` and documented private reporting, triage, remediation, validation, and coordinated disclosure guidance. ADR-0028 establishes a release/compliance evidence layer separate from the Book Model, application domain logic, and publishing engines; its five implementation slices are complete on `main`, while production evidence population and certain repository-control evidence remain explicitly unresolved where authoritative evidence is unavailable. ADR-0029 establishes a versioned project-package boundary that keeps the canonical Book authoritative, SQLite as persistence infrastructure, assets content-addressed, and Save/Open integrity and migration semantics explicit; implementation remains separately gated. ADR-0030 accepts the Gate 9 export UI and native Save As architecture, preserving DesktopStudioCoordinator as the in-memory export/verification authority and placing native dialogs and filesystem writes at the desktop host boundary; Gate 9 implementation Slices 1–5 are complete on `main`. ADR-0031 accepts autosave and crash recovery as a policy layer over the ADR-0029 package Save boundary (no Tiptap persistence); Slices 1–5 are implemented on `main` and close the ADR-0031 sequencing list. ADR-0032 accepts Gate 10 desktop packaging and release-readiness architecture (packaged-resource locator, Windows-first bundle of Gate 5/6 runtimes, no system Java/Typst fallback). Slices 1–5 are done on `main` (PRs #104–#108). Passing Gate 10 does not declare FOUNDATION-READY. ADR-0033 accepts Phase 1 Book Wizard / Guided Start architecture; Slices 1–5 are implemented on `main`. ADR-0034 accepts Phase 1 Writing Studio architecture; Slices 1–5 are implemented on `main` and the slice sequence is closed — see `docs/adr-0034-closure-reconciliation.md`. ADR-0035 accepts Phase 1 Structure Studio architecture; Slices 1–5 are implemented on `main` and the slice sequence is closed — see `docs/adr-0035-closure-reconciliation.md`. ADR-0036 accepts Phase 1 Design Studio architecture; Slices 1–3 are done on `main` (PRs #139–#140, #142) and the slice sequence is closed — see `docs/adr-0036-closure-reconciliation.md`. ADR-0037 accepts Phase 1 Metadata Wizard architecture; Slices 1–3 are implemented on `main` (PRs #147, #149, #151) and the slice sequence is closed — see `docs/adr-0037-closure-reconciliation.md`. ADR-0038 accepts Phase 1 Cover Wizard architecture (image cover), including an optional `publishing.coverAssetId` Book Model field and an amendment to ADR-0010 for EPUB cover semantics; implementation requires separate explicit authorization. ADR-0039 accepts the Phase 1 studio shell and guided UX architecture (start screen, six-step studio, one outline, Guide panel; presentation only, no Book Model or engine change); Slices 1–7 are implemented and the slice sequence is closed; further slices require separate explicit authorization. ADR-0040 accepts Word `.docx` import with embedded images (in-house OOXML reader over the already-shipped `fflate`; amends ADR-0015 §2.1/§2.3 and ADR-0020 INV-1/INV-2 for `.docx` only; no Book Model change); implementation requires separate explicit authorization.

## Gate 8 closure

Gate 8 Desktop Studio Integration is **implementation-complete** on `main`. Slices 1–5 are implemented under ADR-0019 through ADR-0023. No Gate 8 implementation slice remains authorized-but-unimplemented. This closure is a documentation reconciliation only; it does not authorize new implementation scope.

## Contributor Readiness closure

The Contributor Readiness governance set is reconciled as follows:

- **ADR-0024 — DCO 1.1 contribution sign-off:** **Accepted**; contribution sign-off enforcement is implemented through the existing repository CI/branch-protection controls.
- **ADR-0025 — Project Stewardship & Maintainer Governance:** **Accepted**; the documented stewardship and maintainer governance policy is recorded in the repository.
- **ADR-0026 — Code of Conduct Governance:** **Accepted**; the documented Code of Conduct governance policy is recorded in the repository.
- **ADR-0027 — Security Disclosure and Vulnerability Response Governance:** **Accepted**; operational security policy is implemented on `main` through **PR #64**, including root `SECURITY.md` and documented private reporting, triage, remediation, validation, and coordinated disclosure guidance. Merge commit: `2ac1bf5c87e44007de1c10c3e0ef0fa731e0dcae`.

This reconciliation records the current governance state only. It does **not** declare broader `FOUNDATION-GOVERNANCE-READY` or final project-wide Contributor Readiness status, and it authorizes no new implementation scope.

## ADR-0028 closure

ADR-0028 Release & Compliance Architecture is **implementation-complete and reconciled** on `main` through PRs #73–#77. The five slices establish the evidence inventory contract, third-party notice maintenance mechanism, font provenance policy, release artifact manifest/evidence mechanism, and reproducibility/compliance verification mechanism.

Production evidence population for Gate 5/6 runtimes, Gate 6 fonts, desktop-path npm closure, and Tauri/Cargo crate closure is recorded under evidence ops Slices 1–5. **`FOUNDATION-READY` is declared** in `docs/FOUNDATION-READY-DETERMINATION.md` (2026-09-24); signing/multi-OS packaging is waived as a Phase 0 requirement. Full branch-protection configuration remains not independently re-verified beyond the post–Gate 10 closure API check. These notes do not reopen ADR-0028.

See `docs/release-compliance/ADR-0028-CLOSURE-RECONCILIATION.md` for the detailed closure record.

## Governance

The project follows `docs/governance/CONVERSATION-TO-KNOWLEDGE-POLICY.md`.

Important conversations are captured under `docs/conversations/` and durable decisions are promoted into ADRs or other authoritative project documents.

See also `docs/FOUNDATION-READINESS-REPORT.md`, `docs/FOUNDATION-READINESS-CLOSURE-AND-NEXT-ARCHITECTURE.md`, and `docs/IMPLEMENTATION-BACKLOG.md`.

## Pending decisions

- ~~Final PDF renderer after Typst/pdf-lib/Chromium bake-off~~ — resolved by ADR-0013: Typst **v0.15.1** selected as production PDF publishing renderer; implementation requires separate explicit authorization
- Exact Temurin patch/build, SHA-256, and per-platform smoke-tested images (Temurin 21 LTS family and `jlink` default **Accepted** in ADR-0012; Gate 5 inventory pins exist; packaged desktop discovery is Gate 10 / ADR-0032)
- Bundled-font policy — **architecture policy established by ADR-0028 Slice 3; Gate 6 four Noto fonts cleared (confirmed/conditional OFL) under evidence ops Slice 2; additional fonts remain evidence-dependent**
- ~~Contributor agreement mechanism (CLA/DCO)~~ — resolved by ADR-0024: DCO 1.1 **Accepted** and enforcement implemented
- ~~Stewardship and maintainer governance~~ — resolved by ADR-0025: **Accepted**; documented governance policy recorded
- ~~Code of Conduct governance~~ — resolved by ADR-0026: **Accepted**; documented governance policy recorded
- ~~Security disclosure and vulnerability response governance~~ — resolved by ADR-0027: **Accepted** and operational security policy implemented on `main` through PR #64
- Whether `FOUNDATION-GOVERNANCE-READY` / `ROADMAP.md` `FOUNDATION-READY` can be declared — **declared** (2026-09-24; `docs/FOUNDATION-READY-DETERMINATION.md`)
- ~~**Selected next product path:** Phase 1 Book Wizard / Guided Start~~ — ADR-0033 **Accepted**; Slices 1–5 **done** (PRs #117–#121) — see `docs/adr-0033-closure-reconciliation.md`
- ~~**Selected next product path:** Phase 1 Writing Studio~~ — ADR-0034 **Accepted**; Slices 1–5 **done** (PRs #124–#126, #128, #129) — see `docs/adr-0034-closure-reconciliation.md`
- ~~**Selected next product path:** Phase 1 Structure Studio~~ — ADR-0035 **Accepted**; Slices 1–5 **done** (PRs #132–#136) — see `docs/adr-0035-closure-reconciliation.md`
- ~~**Selected next product path:** Phase 1 Design Studio~~ — ADR-0036 **Accepted**; Slices 1–3 **done** (PRs #139–#140, #142) — see `docs/adr-0036-closure-reconciliation.md`
- ~~**Selected next product path:** Phase 1 Metadata Wizard~~ — ADR-0037 **Accepted**; Slices 1–3 **done** (PRs #147, #149, #151) — see `docs/adr-0037-closure-reconciliation.md`
- Phase 1 Cover Wizard (image cover) — ADR-0038 **Accepted** (PR #153); Slice 1 (cover model and contract) done (PR #163); Slice 2 (image checks) done (PR #177); Slice 3 (wizard chrome) done (PR #179); Slice 4 (EPUB cover) done (PR #181); Slice 5 (HTML and PDF cover) done (PR #183); Slice 6 (hardening and closure) done (PR #185); sequence closed — see `docs/PHASE-1-COVER-WIZARD-SELECTION.md`
- **Selected next product path:** Phase 1 Studio Shell & Guided UX — ADR-0039 **Accepted** (PR #154); Slices 1–7 **done** (PRs #155–#160 and closing PR) — see `docs/adr-0039-closure-reconciliation.md`
- AI/Ollama and DTP/page layout remain future work and must not displace the next Phase 1 domain selection
- ~~Exact Tiptap/ProseMirror (editor) package versions~~ — resolved by ADR-0008 (OSS pins Frozen; implementation still gated)
- ~~Frontend bundler (e.g. Vite) exact version~~ — Vite **8.2.2** recorded with the desktop shell (`apps/desktop`)
- ~~Final Tauri / React / TypeScript / SQLite desktop baseline versions~~ — resolved by ADR-0007
- ~~How to merge or renumber the unmerged Book Model work on PR #1~~ — resolved by ADR-0006: reused, reconciled, and landed as `@openbook/book-model` (PR #1's `docs/adr/0001` not used; 0001 stays reserved)

## Gate 9 status

ADR-0030 is **Accepted**. Gate 9 implementation is **complete** on `main` through Slices 1–5:

1. export host contract/adapter;
2. native Save-As host contract/adapter;
3. export → Save-As wiring;
4. React export UI + Tauri dialog / atomic-write host;
5. end-to-end export verification and hardening.

This closure is a documentation reconciliation of the implemented boundary. It does not authorize Gate 10 packaging or unrelated product work.

## ADR-0031 status

ADR-0031 (Autosave & Crash Recovery) is **Accepted**. Slices 1–5 are **done** on `main` (#98–#102; Slice 5 merge `d51121d`). Sequencing is closed. React recover/discard chrome remains a later, separately gated follow-up.

## Gate 10 status

ADR-0032 is **Accepted**. Slices 1–5 are **done** (PR #104–#108). `FOUNDATION-READY` is declared separately — see `docs/FOUNDATION-READY-DETERMINATION.md`.

## Phase 1 status

ADR-0033 (Book Wizard / Guided Start) is **Accepted**. Slices 1–5 are **done** on `main` (PRs #117–#121). Sequencing is closed — see `docs/adr-0033-closure-reconciliation.md`.

ADR-0034 (Writing Studio) is **Accepted**. Slices 1–5 are **done** on `main` (PRs #124–#126, #128, #129). Sequencing is closed — see `docs/adr-0034-closure-reconciliation.md`.

ADR-0035 (Structure Studio) is **Accepted**. Slices 1–5 are **done** on `main` (PRs #132–#136). Sequencing is closed — see `docs/adr-0035-closure-reconciliation.md`.

ADR-0036 (Design Studio) is **Accepted**. Slices 1–3 are **done** on `main` (PRs #139–#140, #142). Sequencing is closed — see `docs/adr-0036-closure-reconciliation.md`.

ADR-0037 (Metadata Wizard) is **Accepted** (PR #144). Slices 1–3 are **done** on `main` (PRs #147, #149, #151). Sequencing is closed — see `docs/adr-0037-closure-reconciliation.md`.

ADR-0038 (Cover Wizard, image cover) is **Accepted** (PR #153). It adds an optional `publishing.coverAssetId` Book Model field and amends ADR-0010 to bring cover semantics into the EPUB engine. Slice 1 (cover model and contract, `docs/adr-0038-slice-1-cover-contract.md`) is done on main (PR #163). Slice 2 (image checks, `docs/adr-0038-slice-2-image-checks.md`) is done on main (PR #177). Slice 3 (Cover Wizard chrome, `docs/adr-0038-slice-3-cover-wizard-chrome.md`) is done on main (PR #179). Slice 4 (EPUB cover, `docs/adr-0038-slice-4-epub-cover.md`) is done on main (PR #181). Slice 5 (HTML and PDF cover, `docs/adr-0038-slice-5-html-pdf-cover.md`) is done on main (PR #183). Slice 6 (hardening and closure, `docs/adr-0038-slice-6-hardening.md`, `docs/adr-0038-closure-reconciliation.md`) is done on main (PR #185); the sequence is closed — see `docs/PHASE-1-COVER-WIZARD-SELECTION.md`.

ADR-0039 (Studio Shell & Guided UX) is **Accepted** (PR #154). It replaces the developer page with a start screen, a six-step book studio, one outline, and a Guide panel; presentation only. Slice 1 (step and guide contract) is done (PR #155). Slice 2 (shell frame) is done (PR #156). Slice 3 (outline and Write step) is done (PR #157). Slice 4 (studio steps) is done (PR #158) and amended ADR-0022 so the book check may run from VALIDATION onward. Slice 5 (Guide panel) is done (PR #159). Slice 6 (start screen) is done (PR #160). Slice 7 (hardening) closes the sequence — see `docs/adr-0039-closure-reconciliation.md`. ADR-0038 Cover Wizard is unblocked; its Slice 1 awaits authorization.

ADR-0040 (Word `.docx` import, with embedded images) is **Accepted** (PR #164). It amends the ADR-0015 binary-format deferral and the ADR-0020 format firewall for `.docx` only, reuses `fflate` 0.8.3 from the shipped closure, and ingests images through the ADR-0017/ADR-0021 asset pipeline. No Book Model change. Slice 1 (container reader and limits) is done (PR #166) — see `docs/adr-0040-slice-1-docx-container.md`. Slice 2 (text and structure mapping, `.docx` switched on in the importer) is done (PR #168) — see `docs/adr-0040-slice-2-docx-text-structure.md`. Slice 3 (pictures through the asset pipeline; the coordinator domain accepts `.docx`) is done (PR #170) — see `docs/adr-0040-slice-3-docx-pictures.md`. Slice 4 (desktop import surface: start screen, Write, Guide summary, size-checked host read) is done (PR #172) — see `docs/adr-0040-slice-4-docx-import-ui.md`. Slice 5 (hardening, fixes from the maintainer's manuscript, closure) is done (PR #174); the slice sequence is closed — see `docs/adr-0040-closure-reconciliation.md`. A §4.3 follow-up (front-matter titles that start with a known title, such as “Preface for Parents”) is done (PR #189) — see `docs/adr-0040-front-matter-title-variants.md`. Fixes found testing the maintainer's book (PR #200) changed §4.5 (a Word line break starts a new paragraph in body text), added a large-picture import warning, and, under ADR-0013 §6, ordered PDF fonts by language and pinned Noto Serif/Sans Italic and Noto Emoji — see `docs/book-test-fixes-proposal.md`.

ADR-0041 (Lesson box, a semantic callout block) is **Accepted** (PR #192); Slice 1 (model, `schemaVersion` 2, contract — `docs/adr-0041-slice-1-callout-model.md`) is done on main (PR #196); Slice 2 (EPUB, HTML, PDF — `docs/adr-0041-slice-2-callout-publishing.md`) is done on main (PR #198); Slice 3 (Write controls — `docs/adr-0041-slice-3-write-controls.md`) is done on main (PR #202); Slice 4 (book-wide conversion — `docs/adr-0041-slice-4-bookwide-convert.md`) is done on main (PR #204); Slice 5 (hardening and closure — `docs/adr-0041-slice-5-hardening.md`, `docs/adr-0041-closure-reconciliation.md`) is done on main (PR #206); ADR-0041 is closed. It adds one `ContentBlock` member, `callout` (plain-text title + one paragraph), rendered as a framed box in EPUB, HTML, and PDF with styles emitted only when a book has a callout; Writing Studio actions to make, remove, and book-wide convert lesson boxes. No new dependency. `schemaVersion` bumps to 2 with an identity migration (§6, decided). Positioned text boxes and picture-book layouts stay Phase 2 — see `docs/PHASE-1-LESSON-BOX-SELECTION.md`.

## Decision status meanings

- **PROPOSED:** suggested but not approved
- **UNDER REVIEW:** actively being evaluated
- **ACCEPTED:** approved direction
- **FROZEN:** implementation must follow unless formally changed
- **SUPERSEDED:** replaced by a later decision
- **REJECTED:** explicitly not adopted
- **DEPRECATED:** no longer recommended
