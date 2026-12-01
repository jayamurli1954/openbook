// SPDX-License-Identifier: Apache-2.0
/**
 * ADR-0042 Slice 3 — the paperback PDF in the Publish step: the trim sizes offered, the size
 * remembered per book on this computer, and the plain summary shown after an export.
 * Free of React and Tauri so it can be tested.
 */
import type { PublishingDiagnostic } from "@openbook/pdf";
import {
  PRINT_PAGE_LIMIT_MESSAGE,
  PRINT_TRIM_SIZES,
  type PdfPrintProfile,
  type PrintTrimId,
  type PrintTrimSize,
} from "@openbook/pdf/print-profile";

export { PRINT_PAGE_LIMIT_MESSAGE, PRINT_TRIM_SIZES };

/** Size a book starts with until one is remembered (maintainer, 2026-12-01: "5.5 × 8.5 in"). */
export const DEFAULT_PAPERBACK_TRIM: PrintTrimId = "5.5x8.5";

export function paperbackTrim(id: string): PrintTrimSize | undefined {
  return PRINT_TRIM_SIZES.find((size) => size.id === id);
}

/** File-name stem for a paperback PDF, e.g. "Little Krishna's Wisdom (paperback 5.5x8.5)". */
export function paperbackSuggestedTitle(title: string, profile: PdfPrintProfile): string {
  return `${title.trim() || "Untitled Book"} (paperback ${profile.trim})`;
}

// --- Remembering the size, per book, on this computer ----------------------------------------

/** The bit of browser storage this needs; injected so tests and blocked storage are safe. */
export interface PaperbackTrimStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const KEY_PREFIX = "openbook.paperbackTrim.";

/**
 * The trim remembered for a book, or the default. `bookKey` is the project id; an unsaved book
 * (no id) is never remembered. Storage errors only mean nothing is remembered.
 */
export function readPaperbackTrim(storage: PaperbackTrimStorage | undefined, bookKey: string | null): PrintTrimId {
  if (!storage || !bookKey) return DEFAULT_PAPERBACK_TRIM;
  try {
    const stored = storage.getItem(KEY_PREFIX + bookKey);
    return stored && paperbackTrim(stored) ? (stored as PrintTrimId) : DEFAULT_PAPERBACK_TRIM;
  } catch {
    return DEFAULT_PAPERBACK_TRIM;
  }
}

export function rememberPaperbackTrim(
  storage: PaperbackTrimStorage | undefined,
  bookKey: string | null,
  trim: PrintTrimId,
): void {
  if (!storage || !bookKey) return;
  try {
    storage.setItem(KEY_PREFIX + bookKey, trim);
  } catch {
    // Blocked or full storage: the size just isn't remembered.
  }
}

// --- The summary after an export -------------------------------------------------------------

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function quotedSections(diagnostics: readonly PublishingDiagnostic[]): string {
  const names = [...new Set(diagnostics.map((d) => /“([^”]*)”/.exec(d.message)?.[1]).filter(Boolean))];
  return names.map((name) => `“${name}”`).join(", ");
}

/**
 * One plain paragraph after a paperback export: size, pages, the cover reminder, and the
 * picture check grouped into one line instead of one per picture (ADR-0042 §2.3).
 */
export function summarizePaperbackExport(result: {
  readonly pageCount: number;
  readonly profile: PdfPrintProfile;
  readonly diagnostics: readonly PublishingDiagnostic[];
}): string {
  const trim = paperbackTrim(result.profile.trim);
  const parts = [
    `Saved the paperback PDF: ${plural(result.pageCount, "page", "pages")}, ${trim?.label ?? result.profile.trim}. Upload your cover separately.`,
  ];
  const low = result.diagnostics.filter((d) => d.code === "PRINT_IMAGE_LOW_RESOLUTION");
  const fine = result.diagnostics.filter((d) => d.code === "PRINT_IMAGE_BELOW_IDEAL");
  if (result.diagnostics.some((d) => d.code === "PRINT_IMAGE_UNCHECKED")) {
    parts.push("Picture sharpness could not be checked for this book.");
  } else {
    if (low.length > 0) {
      parts.push(
        `${plural(low.length, "picture", "pictures")} may print blurry: ${quotedSections(low)}. Use larger pictures (at least 300 dpi) for sharp print.`,
      );
    }
    if (fine.length > 0) {
      const dpis = fine.map((d) => Number(/(\d+) dpi/.exec(d.message)?.[1])).filter((n) => n > 0);
      const range =
        dpis.length > 0 ? (Math.min(...dpis) === Math.max(...dpis) ? `${Math.min(...dpis)} dpi` : `${Math.min(...dpis)}–${Math.max(...dpis)} dpi`) : "under 300 dpi";
      parts.push(
        `${plural(fine.length, "picture prints", "pictures print")} at ${range}. ${fine.length === 1 ? "It" : "They"} should look fine; 300 dpi is ideal.`,
      );
    }
  }
  return parts.join(" ");
}
