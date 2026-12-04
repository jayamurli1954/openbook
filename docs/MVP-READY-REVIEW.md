# OpenBook — MVP-READY Gate Review

- **Status:** Review: **not yet declared**. G2 and G3 are closed (PR #220); G1, the first-time walkthrough, remains (§4, §6).
- **Date:** 2026-12-01
- **Baseline:** `main` at `efc16b4` (PR #218, ADR-0042 closed)
- **Authority:** ROADMAP.md §3, Phase 1 — MVP Acceptance Gate (`MVP-READY`)
- **Prior record:** `docs/FOUNDATION-READY-DETERMINATION.md` (Phase 0, declared 2026-09-24)
- **Implementation authorization:** Documentation only. This review authorizes no code.

## 1. Purpose

Check every point of the Phase 1 gate against what is built and tested, list what is missing, and propose how to close it, so the maintainer can declare `MVP-READY`.

## 2. Phase 1 capabilities (ROADMAP §3.1–3.11)

| ROADMAP item | Built by | Status |
|---|---|---|
| 3.1 Book Wizard | ADR-0033 Guided Start (PRs #117–#121) | Done |
| 3.2 Book Idea and Outline | Outline editing: ADR-0035 Structure Studio (PRs #132–#136) | Done for the author's own outline. The *optional* AI outline belongs to Phase 3 (AI is not an MVP dependency); not required. |
| 3.3 Writing Studio | ADR-0034 (PRs #124–#129); lesson boxes ADR-0041 (PRs #196–#206) | Done |
| 3.4 Structure Studio | ADR-0035 | Done |
| 3.5 Basic Design Studio | ADR-0036 (PRs #139–#142) | Done |
| 3.6 Metadata Wizard | ADR-0037 (PRs #147–#151) | Done |
| 3.7 Cover Wizard | ADR-0038 (PRs #163–#185) | Done |
| 3.8 EPUB Engine | ADR-0009/0010 (Gates 1–3) | Done |
| 3.9 Preview | ADR-0039 studio steps and Preview stage (PRs #155–#161) | Done |
| 3.10 Book Doctor | ADR-0018/0022 | Done |
| 3.11 EPUB Validation | ADR-0012 (EPUBCheck 5.3.0, Gate 5) | Done |
| Beyond the list | Word import (ADR-0040), paperback PDF (ADR-0042, an early part of Phase 2 §4.5) | Done |

## 3. Gate requirements (ROADMAP §3, "Gate requirements")

The gate's workflow is *create book → chapters → write → design → metadata → cover → EPUB → validate → preview*. It is walked in English and Kannada by `studioShellHardening.e2e.test.ts` and the eleven other `*Hardening.e2e` / end-to-end tests.

| # | Requirement | Evidence | Result |
|---|---|---|---|
| 1 | New user completes the basic workflow without documentation | Guided start screen, six labelled steps, the Guide panel with help at every step, plain-language error messages (ADR-0039; internal-term checks in tests). The maintainer has used the app on a real 25-story book, but with help in conversation. | **Gap G1:** no observed first-time user yet |
| 2 | Book Model persists and reloads correctly | Package Save → Open and autosave → Open, compared byte for byte, in the hardening tests (cover, lesson box, paperback, Word import); the version 1 → 2 upgrade on open | Met |
| 3 | EPUB passes EPUBCheck | Gate 5 CI job builds EPUBCheck 5.3.0 and runs the validator tests. The maintainer's book: 0 fatals, 0 errors, 0 warnings, 0 infos (ADR-0041 §4; the sparkle preview also clean). | Met |
| 4 | Navigation/TOC works | EPUB nav and landmarks tests; Kindle Previewer table of contents on the real book | Met |
| 5 | Metadata correctly packaged | Metadata Wizard tests and hardening e2e (title, authors, language, publisher, dates in the OPF) | Met |
| 6 | Images render correctly | Picture import, EPUB/HTML/PDF picture tests, PR #194 fix; real book's 26 pictures in Kindle Previewer and KDP | Met |
| 7 | Unicode content works | Kannada and mixed-script fixtures across the Book Model, editor, package, and all engines | Met |
| 8 | At least one Indic-script fixture works | `kannada-prose`, `indic-conjunct-shaping`, `mixed-english-kannada` fixtures; Kannada e2e tests in every hardening suite | Met |
| 9 | Accessibility baseline checks pass | The app UI has colour-contrast and keyboard tests (ADR-0039 Slice 7). Books get picture descriptions with a `MISSING_ALT_TEXT` note when absent, `lang`, nav and landmarks, and lesson boxes as `role="note"`. **But** no accessibility baseline is written down, and the EPUB has **no accessibility metadata** (`schema:accessMode`, `accessibilityFeature`, `accessibilityHazard`, `accessibilitySummary`). KDP asked about accessibility on upload. | **Closed — PR #220:** `docs/ACCESSIBILITY-BASELINE.md` written; every EPUB declares EPUB Accessibility 1.1 features (no conformance claim); the real book declares `alternativeText` and passes EPUBCheck with 0 messages |
| 10 | Import/export round-trip tests for supported formats | Markdown and Word import tests; editor ↔ Book round trip; package round trip; EPUB/HTML/PDF determinism | Met |
| 11 | No data loss in normal save/reload | Save/reload tests above; PR #194 fixed pictures turning into text in Write. Slice 4 of ADR-0042 found that the **first** package save writes a placeholder project id; later saves fix it. No content is lost, but a per-book setting can be. | **Closed — PR #220:** the first package save writes the permanent project id (regression test) |
| 12 | Automated unit and integration tests pass | 12 workspaces, 885 tests, 0 failed, 0 skipped locally (2026-12-01); CI green on every merge | Met |
| 13 | Critical-path end-to-end tests pass | 12 end-to-end suites (start, write, structure, design, metadata, cover, Word import, lesson box, export/save, paperback) pass | Met |

## 4. Gaps

- **G1 — First-time user walkthrough.** This can't be automated. Someone who hasn't used OpenBook (or the maintainer, without help) makes a short book from start to EPUB using only the app and its Guide. Anywhere they get stuck is written down.
- **G2 — Accessibility baseline.**
  - Write the baseline down: picture descriptions, language, reading order, navigation and landmarks, contrast in the app, and no colour-only meaning.
  - Have the EPUB declare what it meets, using standard EPUB Accessibility 1.1 metadata. This is a few `<meta>` lines in the OPF, derived from the book: for example, `accessMode` textual and visual, `accessibilityFeature` alternativeText when every picture has a description, `accessibilityHazard` none, and a generated `accessibilitySummary`.
  - This is a small EPUB-engine change and needs its own proposal. EPUBCheck validates these properties.
- **G3 — Stable project id from the first save.** The first package save should write the same id that later saves write. This is a small coordinator fix in the save path (ADR-0031 area) with a regression test.

## 5. Not required for MVP-READY

- The AI outline (§3.2 says "optionally"; AI is Phase 3)
- Signing and multi-OS packaging (`docs/FOUNDATION-READY-DETERMINATION.md` §4 already records the formal position)
- Paperback page padding, cover wraps, bleed (Phase 2)

## 6. Decision

**Decided 2026-12-01 by the maintainer: "Close gaps first."** G2 and G3 get one proposal and slice; G1 is the maintainer's walkthrough; then `docs/MVP-READY-DETERMINATION.md`. The options considered:


**How should Phase 1 be closed?**

- **Recommended: close the gaps first, then declare.**
  1. One small proposal and slice for G2 (accessibility baseline and EPUB metadata) and G3 (stable first-save id).
  2. Your first-time walkthrough for G1, with anything it finds fixed or recorded.
  3. Then a short `docs/MVP-READY-DETERMINATION.md` declares the gate.
- **Alternative: declare now, with G1–G3 recorded as known limitations.** This is faster, but the gate's accessibility line would be declared without a written baseline.
