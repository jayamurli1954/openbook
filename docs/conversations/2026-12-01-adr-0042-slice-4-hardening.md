# Conversation Record — ADR-0042 Slice 4: paperback PDF hardening and closure

- **Date:** 2026-12-01
- **Participants:** Maintainer + coding agent
- **Topic:** Prove the paperback slices work together; close ADR-0042
- **Related:** `docs/adr-0042-slice-4-hardening.md`; `docs/adr-0042-closure-reconciliation.md`

## Context

Slices 1–3 (PRs #211, #213, #215) added the print profile, the picture check, and the Publish-step paperback PDF. The proposal asked whether closure should wait for a KDP Print Previewer check of an OpenBook-exported file. The maintainer chose "Close without waiting".

## Decisions

1. **End-to-end English and Kannada tests:** package Save → Open, then a paperback through the export controller and the desktop PDF publisher. They also cover the remembered size across a reopen, the reading PDF beside it, determinism, and the 700-page message.
2. **Reading PDF:** checked against `6b5ba06` (identical). No dependency or permission change.
3. **Real book:** compared with the hand-built KDP file.
4. **Finding:** the first package save writes a placeholder project id. It is recorded for a separate fix.
5. **KDP Print Previewer** is recorded as "not run".

## Outcomes

- Merged as PR #217 (merge commit `27a912e`) on 2026-12-01 after the maintainer authorized the merge; all four checks passed. ADR-0042 is closed.
