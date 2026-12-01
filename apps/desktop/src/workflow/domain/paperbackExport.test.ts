// SPDX-License-Identifier: Apache-2.0
/**
 * ADR-0042 Slice 3 — the paperback PDF in the Publish step: summary, remembered size,
 * the controller's paperback path, and the panel's shape.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import type { PublishingDiagnostic } from "@openbook/pdf";
import { DesktopExportController } from "../../host/desktopExportController.js";
import { ExportHostAdapter, type ExportCoordinatorPort } from "./exportHostAdapter.js";
import type { ExportSaveHostRequest, ExportSaveHostResult } from "./exportSaveHostAdapter.js";
import {
  DEFAULT_PAPERBACK_TRIM,
  PRINT_PAGE_LIMIT_MESSAGE,
  PRINT_TRIM_SIZES,
  paperbackSuggestedTitle,
  readPaperbackTrim,
  rememberPaperbackTrim,
  summarizePaperbackExport,
  type PaperbackTrimStorage,
} from "./paperbackExport.js";
import { findInternalTerms } from "./studioShellGuide.js";
import { toAuthorMessage } from "./studioShellErrors.js";
import { DesktopStudioError } from "../../domain/desktopStudioCoordinator.js";

const src = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "src");
const read = (...parts: string[]) => readFileSync(join(src, ...parts), "utf8");

const profile = { kind: "print", trim: "5.5x8.5" } as const;
const note = (section: string, dpi: number): PublishingDiagnostic => ({
  code: "PRINT_IMAGE_BELOW_IDEAL",
  severity: "info",
  message: `A picture in “${section}” prints at ${dpi} dpi. It should look fine; 300 dpi is ideal.`,
});
const warning = (section: string, dpi: number): PublishingDiagnostic => ({
  code: "PRINT_IMAGE_LOW_RESOLUTION",
  severity: "warning",
  message: `A picture in “${section}” may print blurry (${dpi} dpi). Use a larger picture (at least 300 dpi at its printed size) for sharp print.`,
});

test("the summary gives pages, size, the cover reminder, and pictures grouped in one line", () => {
  assert.equal(
    summarizePaperbackExport({ pageCount: 69, profile, diagnostics: [] }),
    "Saved the paperback PDF: 69 pages, 5.5 × 8.5 in. Upload your cover separately.",
  );
  assert.equal(
    summarizePaperbackExport({ pageCount: 69, profile, diagnostics: [note("Story 1", 220), note("Story 2", 241), note("ಹಂಚಿದ ಬೆಣ್ಣೆ", 230)] }),
    "Saved the paperback PDF: 69 pages, 5.5 × 8.5 in. Upload your cover separately. 3 pictures print at 220–241 dpi. They should look fine; 300 dpi is ideal.",
  );
  assert.equal(
    summarizePaperbackExport({ pageCount: 1, profile: { kind: "print", trim: "a5" }, diagnostics: [warning("Story 3", 150), warning("Story 3", 120), note("Story 7", 250)] }),
    "Saved the paperback PDF: 1 page, A5 (5.83 × 8.27 in). Upload your cover separately. 2 pictures may print blurry: “Story 3”. Use larger pictures (at least 300 dpi) for sharp print. 1 picture prints at 250 dpi. It should look fine; 300 dpi is ideal.",
  );
  assert.match(
    summarizePaperbackExport({ pageCount: 9, profile, diagnostics: [{ code: "PRINT_IMAGE_UNCHECKED", severity: "info", message: "x" }, warning("S", 10)] }),
    /Upload your cover separately\. Picture sharpness could not be checked for this book\.$/,
  );
});

test("the size is remembered per book on this computer, and blocked storage only forgets", () => {
  const map = new Map<string, string>();
  const storage: PaperbackTrimStorage = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v) };
  assert.equal(DEFAULT_PAPERBACK_TRIM, "5.5x8.5");
  assert.equal(readPaperbackTrim(storage, "book-a"), "5.5x8.5");
  rememberPaperbackTrim(storage, "book-a", "6x9");
  assert.equal(readPaperbackTrim(storage, "book-a"), "6x9");
  assert.equal(readPaperbackTrim(storage, "book-b"), "5.5x8.5", "per book");
  rememberPaperbackTrim(storage, null, "7x10");
  assert.equal(map.size, 1, "an unsaved book is not remembered");
  map.set("openbook.paperbackTrim.book-c", "4x6");
  assert.equal(readPaperbackTrim(storage, "book-c"), "5.5x8.5", "an unknown stored size falls back");
  const blocked: PaperbackTrimStorage = {
    getItem: () => {
      throw new Error("SecurityError");
    },
    setItem: () => {
      throw new Error("QuotaExceededError");
    },
  };
  assert.equal(readPaperbackTrim(blocked, "book-a"), "5.5x8.5");
  assert.doesNotThrow(() => rememberPaperbackTrim(blocked, "book-a", "6x9"));
  assert.equal(readPaperbackTrim(undefined, "book-a"), "5.5x8.5");
});

test("the export path passes the paperback setting to the PDF export", async () => {
  const calls: unknown[] = [];
  const coordinator = {
    exportPdf: async (options?: unknown) => {
      calls.push(options);
      return { format: "pdf" as const, bytes: new Uint8Array([1]), pageCount: 1, profile: { kind: "reading" as const }, typstSource: "", diagnostics: [] };
    },
  } as unknown as ExportCoordinatorPort;
  const adapter = new ExportHostAdapter(coordinator);
  await adapter.export({ format: "pdf" });
  await adapter.export({ format: "pdf", pdfProfile: profile });
  assert.deepEqual(calls, [{ signal: undefined }, { signal: undefined, profile }]);
});

function controllerWith(result: (request: ExportSaveHostRequest) => ExportSaveHostResult) {
  const requests: ExportSaveHostRequest[] = [];
  const controller = new DesktopExportController({
    exportSaveHost: {
      exportAndSave: async (request) => {
        requests.push(request);
        return result(request);
      },
    },
    getSuggestedTitle: () => "Little Krishna's Wisdom",
    getStage: () => "PREVIEW",
  });
  return { controller, requests };
}

test("a paperback export is named for its size and reports pages and pictures", async () => {
  const { controller, requests } = controllerWith(() => ({
    ok: true,
    path: "D:/Books/Little Krishna's Wisdom (paperback 5.5x8.5).pdf",
    writtenPaths: [],
    exportResult: { format: "pdf", bytes: new Uint8Array([1]), pageCount: 69, profile, typstSource: "", diagnostics: [note("Story 1", 220)] },
  }));
  const status = await controller.exportFormat("pdf", { pdfProfile: profile });
  assert.equal(requests[0]!.suggestedTitle, "Little Krishna's Wisdom (paperback 5.5x8.5)");
  assert.deepEqual(requests[0]!.pdfProfile, profile);
  assert.equal(status.phase, "succeeded");
  assert.equal(
    status.message,
    "Saved the paperback PDF: 69 pages, 5.5 × 8.5 in. Upload your cover separately. 1 picture prints at 220 dpi. It should look fine; 300 dpi is ideal. Saved to D:/Books/Little Krishna's Wisdom (paperback 5.5x8.5).pdf",
  );
  assert.equal(paperbackSuggestedTitle("  ", profile), "Untitled Book (paperback 5.5x8.5)");

  const reading = await controller.exportFormat("pdf");
  assert.equal(requests[1]!.pdfProfile, undefined, "the reading PDF is unchanged");
  assert.equal(requests[1]!.suggestedTitle, "Little Krishna's Wisdom");
  assert.match(reading.message, /^Exported PDF to /);
});

test("a book over the page limit gets the plain message", async () => {
  const { controller } = controllerWith(() => ({
    ok: false,
    stage: "export",
    error: new DesktopStudioError("RENDERER_COMPILER_FAILED", PRINT_PAGE_LIMIT_MESSAGE),
  }));
  const status = await controller.exportFormat("pdf", { pdfProfile: profile });
  assert.equal(status.phase, "failed");
  assert.equal(status.code, "PRINT_PAGE_LIMIT_EXCEEDED");
  assert.equal(toAuthorMessage(status.message, "export"), PRINT_PAGE_LIMIT_MESSAGE);
});

test("the Publish step offers a reading PDF and a paperback PDF with a trim list, in plain words", () => {
  const panel = read("ui", "ExportPanel.tsx");
  assert.match(panel, /title: "PDF for reading"/);
  assert.match(panel, /PDF for a paperback/);
  assert.match(panel, /data-testid="export-paperback-trim"/);
  assert.match(panel, /data-testid="export-paperback"/);
  assert.match(panel, /pdfProfile: \{ kind: "print", trim \}/);
  assert.match(panel, /rememberPaperbackTrim\(localStore\(\), bookKey, trim\)/);
  assert.match(read("EditorSurface.tsx"), /bookKey=\{coordinator\.getState\(\)\.binding\?\.projectId \?\? null\}/);
  assert.equal(PRINT_TRIM_SIZES.length, 8);
  for (const text of [
    "PDF for reading",
    "A copy to read on screen or share.",
    "PDF for a paperback",
    "The inside pages for a printed book (KDP and similar). Upload the cover separately.",
    "Trim size",
    "Pick a size your print service offers for your ink.",
    "Export paperback PDF…",
    "Making the paperback PDF…",
    summarizePaperbackExport({ pageCount: 69, profile, diagnostics: [warning("Story 3", 150), note("Story 1", 220)] }),
    PRINT_PAGE_LIMIT_MESSAGE,
  ]) {
    assert.deepEqual(findInternalTerms(text), [], text);
  }
});
