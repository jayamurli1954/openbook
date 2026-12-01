// SPDX-License-Identifier: Apache-2.0
/**
 * ADR-0042 Slice 3 — a paperback export through the real coordinator and the desktop PDF
 * publisher (packaged-runtime path), where the Typst runtime is present.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { DesktopStudioCoordinator, countPdfPages } from "../../domain/desktopStudioCoordinator.js";
import { resolveDesktopPublishingRuntimes } from "../../host/packagedPublishingHost.js";
import { InMemorySqliteConnection } from "../../persistence/sqliteDriver.js";
import { SqliteProjectPersistence } from "../../persistence/sqlitePersistence.js";
import { summarizePaperbackExport } from "./paperbackExport.js";

const runtime = await resolveDesktopPublishingRuntimes();
const hasTypst = runtime.mode !== "missing_runtime" && runtime.pdf !== null;

const PNG_1X1 = Uint8Array.from(
  Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
  ),
);

function mediaBoxesIn(pdf: Uint8Array): string[] {
  return [...new TextDecoder("latin1").decode(pdf).matchAll(/\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)\s*\]/g)].map(
    (m) => `${(Number(m[1]) / 72).toFixed(2)}x${(Number(m[2]) / 72).toFixed(2)}`,
  );
}

async function readyForExport(coordinator: DesktopStudioCoordinator): Promise<void> {
  while (coordinator.getState().stage !== "VALIDATION") assert.ok(coordinator.advanceStage());
  const report = await coordinator.runValidation();
  assert.equal(report.summary.isClean, true, JSON.stringify(report.summary));
  while (coordinator.getState().stage !== "PREVIEW") assert.ok(coordinator.advanceStage());
}

for (const [language, title, chapter] of [
  ["en", "Little Krishna Wisdom Stories", "Story 1: The Chariot Lesson"],
  ["kn", "ಪುಟ್ಟ ಕೃಷ್ಣನ ಕಥೆಗಳು", "ರಥದ ಪಾಠ"],
] as const) {
  test(`${language}: a paperback export is the trim size, counts its pages, and checks its pictures`, { skip: !hasTypst }, async () => {
    const coordinator = new DesktopStudioCoordinator({
      persistence: new SqliteProjectPersistence(new InMemorySqliteConnection()),
      idSeed: `paperback-${language}`,
    });
    try {
      coordinator.getSession().updateMetadata({ title, language, authors: ["Muralidhar Rao"] });
      const chapterId = coordinator.getBook().chapters[0]!.id;
      coordinator.getSession().updateSectionTitle(chapterId, chapter);
      while (coordinator.getState().stage !== "ASSETS") assert.ok(coordinator.advanceStage());
      await coordinator.insertImageBlock({
        sectionId: chapterId,
        atIndex: 0,
        ingest: { content: PNG_1X1, originalFilename: "river.png", kind: "image", altText: "A river" },
      });
      await readyForExport(coordinator);

      const reading = await coordinator.exportPdf();
      assert.deepEqual(reading.profile, { kind: "reading" });
      assert.equal(reading.diagnostics.filter((d) => d.code.startsWith("PRINT_IMAGE")).length, 0);
      assert.deepEqual(new Set(mediaBoxesIn(reading.bytes)), new Set(["5.83x8.27"]), "reading PDF stays A5");

      const profile = { kind: "print", trim: "5.5x8.5" } as const;
      const paperback = await coordinator.exportPdf({ profile });
      assert.deepEqual(paperback.profile, profile);
      assert.equal(paperback.pageCount, countPdfPages(paperback.bytes));
      assert.ok(paperback.pageCount >= 2);
      assert.deepEqual(new Set(mediaBoxesIn(paperback.bytes)), new Set(["5.50x8.50"]));
      assert.doesNotMatch(paperback.typstSource, /paper: "a5"/);
      const blurry = paperback.diagnostics.filter((d) => d.code === "PRINT_IMAGE_LOW_RESOLUTION");
      assert.equal(blurry.length, 1);
      assert.ok(blurry[0]!.message.includes(`“${chapter}”`));
      assert.match(
        summarizePaperbackExport({ pageCount: paperback.pageCount, profile, diagnostics: paperback.diagnostics }),
        new RegExp(`^Saved the paperback PDF: ${paperback.pageCount} pages, 5\\.5 × 8\\.5 in\\. Upload your cover separately\\. 1 picture may print blurry: “${chapter}”\\.`),
      );
    } finally {
      await coordinator.close();
    }
  });
}
