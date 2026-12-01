// SPDX-License-Identifier: Apache-2.0
/**
 * ADR-0042 Slice 4 — the paperback PDF end to end, for an English and a Kannada book with
 * stories, pictures, lesson boxes, and a cover: package Save → Open, then a paperback export
 * through the export controller and the desktop PDF publisher (packaged-runtime path); the
 * trim remembered across a reopen; the reading PDF beside it; determinism; and the page limit.
 * Skips where the Typst runtime is absent, like the Slice 3 end-to-end test.
 */
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { createHash } from "node:crypto";
import { deflateSync } from "node:zlib";
import type { ContentBlock } from "@openbook/book-model";
import { DesktopStudioCoordinator, countPdfPages } from "../../domain/desktopStudioCoordinator.js";
import { DesktopExportController } from "../../host/desktopExportController.js";
import { resolveDesktopPublishingRuntimes } from "../../host/packagedPublishingHost.js";
import { InMemorySqliteConnection } from "../../persistence/sqliteDriver.js";
import { SqliteProjectPersistence } from "../../persistence/sqlitePersistence.js";
import { ExportSaveHostAdapter } from "./exportSaveHostAdapter.js";
import {
  PRINT_PAGE_LIMIT_MESSAGE,
  readPaperbackTrim,
  rememberPaperbackTrim,
  type PaperbackTrimStorage,
} from "./paperbackExport.js";
import type { ISaveAsHostAdapter, SaveAsHostRequest } from "./saveAsHostAdapter.js";
import { toAuthorMessage } from "./studioShellErrors.js";

const runtime = await resolveDesktopPublishingRuntimes();
const hasTypst = runtime.mode !== "missing_runtime" && runtime.pdf !== null;

/** A small grey PNG; different widths give different files (assets are stored by content). */
function png(width: number): Uint8Array {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buf: Buffer) => {
    let c = 0xffffffff;
    for (const byte of buf) c = crcTable[(c ^ byte) & 0xff]! ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const typed = Buffer.concat([Buffer.from(type, "latin1"), data]);
    const out = Buffer.alloc(12 + data.length);
    out.writeUInt32BE(data.length, 0);
    typed.copy(out, 4);
    out.writeUInt32BE(crc(typed), 8 + data.length);
    return out;
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(1, 4);
  ihdr[8] = 8;
  const raw = Buffer.alloc(width + 1, 0x80);
  raw[0] = 0;
  return new Uint8Array(
    Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      chunk("IHDR", ihdr),
      chunk("IDAT", deflateSync(raw)),
      chunk("IEND", Buffer.alloc(0)),
    ]),
  );
}

interface Spec {
  readonly label: string;
  readonly language: string;
  readonly title: string;
  readonly box: string;
  readonly stories: readonly string[];
}

const SPECS: readonly Spec[] = [
  { label: "English", language: "en", title: "Little Krishna Wisdom Stories", box: "✨ What We Learned", stories: ["The Chariot Lesson", "The Honest Fruit Seller", "The Shared Butter"] },
  { label: "Kannada", language: "kn", title: "ಪುಟ್ಟ ಕೃಷ್ಣನ ಕಥೆಗಳು", box: "ನಾವು ಕಲಿತದ್ದು", stories: ["ರಥದ ಪಾಠ", "ಪ್ರಾಮಾಣಿಕ ಹಣ್ಣು ಮಾರುವವನು", "ಹಂಚಿದ ಬೆಣ್ಣೆ"] },
];

const coordinatorFor = (seed: string) =>
  new DesktopStudioCoordinator({ persistence: new SqliteProjectPersistence(new InMemorySqliteConnection()), idSeed: seed });

/** A Save dialog that "saves" to memory, recording what it was given. */
class MemorySaveAs implements ISaveAsHostAdapter {
  readonly saved: SaveAsHostRequest[] = [];
  async save(request: SaveAsHostRequest) {
    this.saved.push(request);
    const file = `mem/${request.suggestedTitle}.${request.format}`;
    return { ok: true as const, path: file, writtenPaths: [file] };
  }
}

function controllerFor(coordinator: DesktopStudioCoordinator, saveAs: ISaveAsHostAdapter) {
  return new DesktopExportController({
    exportSaveHost: ExportSaveHostAdapter.fromPorts(coordinator, saveAs),
    getSuggestedTitle: () => coordinator.getBook().metadata.title,
    getStage: () => coordinator.getState().stage,
  });
}

function mediaBoxesIn(pdf: Uint8Array): Set<string> {
  return new Set(
    [...new TextDecoder("latin1").decode(pdf).matchAll(/\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)\s*\]/g)].map(
      (m) => `${(Number(m[1]) / 72).toFixed(2)}x${(Number(m[2]) / 72).toFixed(2)}`,
    ),
  );
}

async function readyForExport(coordinator: DesktopStudioCoordinator): Promise<void> {
  while (coordinator.getState().stage !== "VALIDATION") assert.ok(coordinator.advanceStage(), coordinator.getState().stage);
  const report = await coordinator.runValidation();
  assert.equal(report.summary.isClean, true, JSON.stringify(report.summary));
  while (coordinator.getState().stage !== "PREVIEW") assert.ok(coordinator.advanceStage());
}

const sha = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

for (const spec of SPECS) {
  test(`${spec.label} book: paperback after Save → Open, remembered size, reading PDF beside it`, { skip: !hasTypst }, async () => {
    const parent = await mkdtemp(path.join(tmpdir(), "ob-paperback-harden-"));
    const projectRoot = path.join(parent, "book.obproj");
    const coordinators: DesktopStudioCoordinator[] = [];
    try {
      // 1. Three stories with a picture and a lesson box each, and a cover.
      const first = coordinatorFor(`paperback-harden-${spec.language}`);
      coordinators.push(first);
      const session = first.getSession();
      session.updateMetadata({ title: spec.title, language: spec.language, authors: ["Muralidhar Rao"] });
      const ids = [first.getBook().chapters[0]!.id];
      session.updateSectionTitle(ids[0]!, spec.stories[0]!);
      for (const story of spec.stories.slice(1)) ids.push(session.addSection({ matter: "main", title: story }).id);
      ids.forEach((id, i) =>
        session.setSectionBlocks(id, [
          { type: "paragraph", id: `p${i}`, inlines: [{ type: "text", text: `${spec.stories[i]} — story text.` }] },
          { type: "callout", id: `box${i}`, title: spec.box, inlines: [{ type: "text", text: "Be kind." }] } as ContentBlock,
        ]),
      );
      while (first.getState().stage !== "ASSETS") assert.ok(first.advanceStage());
      for (const [i, id] of ids.entries()) {
        await first.insertImageBlock({ sectionId: id, atIndex: 1, ingest: { content: png(i + 1), originalFilename: `pic${i}.png`, kind: "image", altText: "A picture" } });
      }
      const cover = await first.ingestAsset({ content: png(9), originalFilename: "cover.png", kind: "image", altText: "Cover" });
      session.setCover(cover.assetRef!.id, "The book cover");

      // 2. Package Save → Open in a new studio.
      first.bindPackageRoot(projectRoot);
      await first.saveProject(spec.title);
      // The first package save writes a placeholder project id; every later save (autosave
      // included) writes the stable one that reopening uses. Found in Slice 4; see the
      // closure record §5. Save once more, as autosave would after the next edit.
      await first.saveProject(spec.title);
      const projectId = first.getState().binding?.projectId ?? null;
      assert.ok(projectId);
      const opened = coordinatorFor(`paperback-harden-${spec.language}-open`);
      coordinators.push(opened);
      await opened.openFromProjectPackage(projectRoot);
      await readyForExport(opened);

      // 3. Paperback through the controller, as the Publish step does.
      const saveAs = new MemorySaveAs();
      const controller = controllerFor(opened, saveAs);
      const profile = { kind: "print", trim: "5.5x8.5" } as const;
      const status = await controller.exportFormat("pdf", { pdfProfile: profile });
      assert.equal(status.phase, "succeeded", status.message);
      const paperback = saveAs.saved[0]!;
      assert.equal(paperback.suggestedTitle, `${spec.title} (paperback 5.5x8.5)`);
      const pages = countPdfPages(paperback.bytes);
      assert.deepEqual(mediaBoxesIn(paperback.bytes), new Set(["5.50x8.50"]));
      assert.ok(
        status.message.startsWith(`Saved the paperback PDF: ${pages} pages, 5.5 × 8.5 in. Upload your cover separately. 3 pictures may print blurry: `),
        status.message,
      );
      for (const story of spec.stories) assert.ok(status.message.includes(`“${story}”`), story);

      // The same export at the coordinator: no cover page, numbers from page 2, lesson boxes.
      const direct = await opened.exportPdf({ profile });
      assert.equal(sha(direct.bytes), sha(paperback.bytes), "deterministic");
      assert.match(direct.typstSource, /footer: context \{ if counter\(page\)\.get\(\)\.first\(\) > 1/);
      assert.doesNotMatch(direct.typstSource, /#page\(margin: 0pt\)|fit: "contain"/, "no cover page");
      assert.equal(direct.typstSource.split(`#strong[${spec.box}]`).length - 1, 3, "three lesson boxes");

      // 4. Reading PDF of the same book: A5, cover page first, no picture notes.
      const reading = await opened.exportPdf();
      assert.deepEqual(mediaBoxesIn(reading.bytes), new Set(["5.83x8.27"]));
      assert.match(reading.typstSource, /#page\(margin: 0pt\)\[/);
      assert.equal(reading.pageCount, countPdfPages(reading.bytes));
      assert.equal(reading.diagnostics.filter((d) => d.code.startsWith("PRINT_IMAGE")).length, 0);

      // 5. The size chosen is remembered for this book across a reopen; other books start at 5.5 × 8.5.
      const store = new Map<string, string>();
      const storage: PaperbackTrimStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v) };
      const six = await controller.exportFormat("pdf", { pdfProfile: { kind: "print", trim: "6x9" } });
      assert.equal(six.phase, "succeeded");
      assert.deepEqual(mediaBoxesIn(saveAs.saved.at(-1)!.bytes), new Set(["6.00x9.00"]));
      rememberPaperbackTrim(storage, opened.getState().binding?.projectId ?? null, "6x9");
      const again = coordinatorFor(`paperback-harden-${spec.language}-again`);
      coordinators.push(again);
      await again.openFromProjectPackage(projectRoot);
      assert.equal(again.getState().binding?.projectId, projectId, "same book, same key");
      assert.equal(readPaperbackTrim(storage, again.getState().binding?.projectId ?? null), "6x9");
      assert.equal(readPaperbackTrim(storage, "another-book"), "5.5x8.5");
    } finally {
      for (const coordinator of coordinators) await coordinator.close();
      await rm(parent, { recursive: true, force: true });
    }
  });
}

test("a book over the page limit gets the plain message through the Publish step", { skip: !hasTypst }, async () => {
  const coordinator = coordinatorFor("paperback-harden-limit");
  try {
    const session = coordinator.getSession();
    session.updateMetadata({ title: "Long", language: "en", authors: ["Muralidhar Rao"] });
    const first = coordinator.getBook().chapters[0]!.id;
    session.setSectionBlocks(first, [{ type: "paragraph", id: "p0", inlines: [{ type: "text", text: "A page." }] }]);
    for (let i = 1; i <= 700; i++) {
      const id = session.addSection({ matter: "main", title: `Chapter ${i + 1}` }).id;
      session.setSectionBlocks(id, [{ type: "paragraph", id: `p${i}`, inlines: [{ type: "text", text: "A page." }] }]);
    }
    await readyForExport(coordinator);
    const status = await controllerFor(coordinator, new MemorySaveAs()).exportFormat("pdf", { pdfProfile: { kind: "print", trim: "5x8" } });
    assert.equal(status.phase, "failed");
    assert.equal(status.code, "PRINT_PAGE_LIMIT_EXCEEDED");
    assert.equal(toAuthorMessage(status.message, "export"), PRINT_PAGE_LIMIT_MESSAGE);
  } finally {
    await coordinator.close();
  }
});
