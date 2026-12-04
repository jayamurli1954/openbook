// SPDX-License-Identifier: Apache-2.0

import assert from "node:assert/strict";
import * as nodeFs from "node:fs";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { describe, it } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createBook, type AssetRef, type StructuralSection } from "@openbook/book-model";
import { EpubCheckSubprocessAdapter } from "@openbook/validator";
import { unzipSync } from "fflate";
import {
  AssetResolutionError,
  AssetValidationError,
  buildEpub,
  buildEpubArchive,
  buildEpubPackage,
  normalizeDateForZip,
  UnsupportedContentError,
  type AssetResolver,
  type PublishingDiagnostic,
} from "./index.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "../../..");
const spikeDir = path.join(rootDir, ".cache", "spike");
const javaExe =
  process.platform === "win32"
    ? path.join(spikeDir, "temurin-21-minimal-runtime", "bin", "java.exe")
    : path.join(spikeDir, "temurin-21-minimal-runtime", "bin", "java");
const epubcheckJar = path.join(spikeDir, "epubcheck-5.3.0", "epubcheck.jar");
const hasSpikeRuntime =
  nodeFs.existsSync(javaExe) && nodeFs.existsSync(epubcheckJar);

describe("@openbook/epub: EPUB 3.3 Engine Gate 1 (In-Memory Package)", () => {
  it("generates minimum conforming EPUB 3.3 package structure", async () => {
    const book = createBook({
      title: "Conforming Minimal Book",
      authors: ["Author One"],
      language: "en",
    });

    const pkg = await buildEpubPackage(book);

    // Verify in-memory files structure
    assert.ok(Array.isArray(pkg.files));
    assert.ok(pkg.files.length >= 5);

    // 1. mimetype
    const mimetypeFile = pkg.files.find((f) => f.path === "mimetype");
    assert.ok(mimetypeFile, "mimetype file must exist");
    assert.equal(mimetypeFile.mediaType, "text/plain");
    assert.equal(mimetypeFile.content, "application/epub+zip");
    assert.equal(
      typeof mimetypeFile.content === "string"
        ? mimetypeFile.content.length
        : 0,
      20,
      "mimetype content must be exactly 20 bytes",
    );

    // 2. META-INF/container.xml
    const containerFile = pkg.files.find(
      (f) => f.path === "META-INF/container.xml",
    );
    assert.ok(containerFile, "META-INF/container.xml must exist");
    assert.match(
      String(containerFile.content),
      /full-path="EPUB\/package\.opf"/,
    );
    assert.match(
      String(containerFile.content),
      /media-type="application\/oebps-package\+xml"/,
    );

    // 3. EPUB/package.opf
    const opfFile = pkg.files.find((f) => f.path === "EPUB/package.opf");
    assert.ok(opfFile, "EPUB/package.opf must exist");
    assert.equal(opfFile.mediaType, "application/oebps-package+xml");
    assert.match(String(opfFile.content), /<package[^>]+version="3\.0"/);

    // 4. EPUB/nav.xhtml
    const navFile = pkg.files.find((f) => f.path === "EPUB/nav.xhtml");
    assert.ok(navFile, "EPUB/nav.xhtml must exist");
    assert.equal(navFile.mediaType, "application/xhtml+xml");
    assert.match(String(navFile.content), /epub:type="toc"/);

    // 5. EPUB/styles/openbook.css
    const cssFile = pkg.files.find(
      (f) => f.path === "EPUB/styles/openbook.css",
    );
    assert.ok(cssFile, "EPUB/styles/openbook.css must exist");
    assert.equal(cssFile.mediaType, "text/css");
    assert.match(String(cssFile.content), /line-height:\s*1\.55/);

    // 6. Content document
    const chapterFile = pkg.files.find(
      (f) => f.path === "EPUB/text/ch_001.xhtml",
    );
    assert.ok(chapterFile, "EPUB/text/ch_001.xhtml must exist");
    assert.equal(chapterFile.mediaType, "application/xhtml+xml");

    // Manifest check
    const navManifest = pkg.manifest.find((m) => m.id === "nav");
    assert.ok(navManifest);
    assert.equal(navManifest.properties, "nav");

    // Spine check
    assert.ok(pkg.spine.includes("sec-ch-001"));
  });

  it("maps Book Model metadata to Dublin Core in package.opf", async () => {
    const book = createBook({
      title: "Metadata Test Volume",
      authors: ["Jane Doe", "John Smith"],
      language: "en-US",
    });
    book.metadata.identifier = "urn:isbn:978-0-123456-47-2";
    book.metadata.description = "A test book description.";
    book.metadata.publisher = "OpenBook Press";
    book.metadata.rights = "CC BY 4.0";
    book.metadata.publishedAt = "2026-05-15T12:00:00Z";

    const pkg = await buildEpubPackage(book);
    const opfFile = pkg.files.find((f) => f.path === "EPUB/package.opf");
    assert.ok(opfFile);
    const opf = String(opfFile.content);

    assert.match(opf, /<dc:title id="title">Metadata Test Volume<\/dc:title>/);
    assert.match(opf, /<dc:language>en-US<\/dc:language>/);
    assert.match(
      opf,
      /<dc:identifier id="pub-id">urn:isbn:978-0-123456-47-2<\/dc:identifier>/,
    );
    assert.match(opf, /<dc:creator id="creator-1">Jane Doe<\/dc:creator>/);
    assert.match(opf, /<dc:creator id="creator-2">John Smith<\/dc:creator>/);
    assert.match(
      opf,
      /<dc:description>A test book description\.<\/dc:description>/,
    );
    assert.match(opf, /<dc:publisher>OpenBook Press<\/dc:publisher>/);
    assert.match(opf, /<dc:rights>CC BY 4\.0<\/dc:rights>/);
    assert.match(
      opf,
      /<meta property="dcterms:modified">2026-05-15T12:00:00Z<\/meta>/,
    );
  });

  it("maps content blocks and inline formatting to semantic XHTML5", async () => {
    const book = createBook({
      title: "Rich Formatting Test",
      language: "en",
      withOpeningChapter: false,
    });

    const chapter: StructuralSection = {
      id: "ch-formatted",
      kind: "main",
      role: "chapter",
      title: "Formatted Chapter",
      blocks: [
        {
          type: "heading",
          id: "h-sub1",
          level: 2,
          inlines: [{ type: "text", text: "Subheading Level 2" }],
        },
        {
          type: "paragraph",
          id: "p-formatted",
          inlines: [
            { type: "text", text: "Plain text, " },
            {
              type: "emphasis",
              children: [{ type: "text", text: "emphasized text" }],
            },
            { type: "text", text: ", " },
            {
              type: "strong",
              children: [{ type: "text", text: "strong text" }],
            },
            { type: "text", text: ", and a " },
            {
              type: "link",
              href: "https://example.com/ref",
              children: [{ type: "text", text: "hyperlink" }],
            },
            { type: "text", text: "." },
          ],
        },
        {
          type: "quote",
          id: "q-1",
          inlines: [{ type: "text", text: "A memorable blockquote." }],
        },
        {
          type: "list",
          id: "list-ord",
          ordered: true,
          items: [
            [{ type: "text", text: "First item" }],
            [{ type: "text", text: "Second item" }],
          ],
        },
        {
          type: "list",
          id: "list-unord",
          ordered: false,
          items: [
            [{ type: "text", text: "Bullet A" }],
            [{ type: "text", text: "Bullet B" }],
          ],
        },
      ],
    };

    book.chapters = [chapter];

    const pkg = await buildEpubPackage(book);
    const chapterFile = pkg.files.find(
      (f) => f.path === "EPUB/text/ch_001.xhtml",
    );
    assert.ok(chapterFile);
    const xhtml = String(chapterFile.content);

    // Headings
    assert.match(xhtml, /<h1 class="section-title">Formatted Chapter<\/h1>/);
    assert.match(xhtml, /<h2 id="h-sub1">Subheading Level 2<\/h2>/);

    // Inlines
    assert.match(
      xhtml,
      /<p id="p-formatted">Plain text, <em>emphasized text<\/em>, <strong>strong text<\/strong>, and a <a href="https:\/\/example\.com\/ref">hyperlink<\/a>\.<\/p>/,
    );

    // Quote
    assert.match(
      xhtml,
      /<blockquote id="q-1"><p>A memorable blockquote\.<\/p><\/blockquote>/,
    );

    // Lists
    assert.match(
      xhtml,
      /<ol id="list-ord">\s*<li>First item<\/li>\s*<li>Second item<\/li>\s*<\/ol>/,
    );
    assert.match(
      xhtml,
      /<ul id="list-unord">\s*<li>Bullet A<\/li>\s*<li>Bullet B<\/li>\s*<\/ul>/,
    );
  });

  it("preserves English, Kannada, and mixed Unicode code points without entity corruption", async () => {
    const kannadaTitle = "ಕನ್ನಡ ಕಾವ್ಯ ಸಂಗ್ರಹ";
    const kannadaHeading = "ಮೊದಲನೆಯ ಅಧ್ಯಾಯ: ಆರಂಭ";
    const kannadaParagraph =
      "ಕನ್ನಡ ನಾಡು ಮತ್ತು ನುಡಿ ಅತ್ಯಂತ ಶ್ರೀಮಂತ ಪರಂಪರೆಯನ್ನು ಹೊಂದಿದೆ.";
    const mixedText = "OpenBook — ಆಧುನಿಕ ಡಿಜಿಟಲ್ ಪುಸ್ತಕ ಮುದ್ರಣ ವ್ಯವಸ್ಥೆ.";

    const book = createBook({
      title: kannadaTitle,
      authors: ["ಕವಿ"],
      language: "kn",
      withOpeningChapter: false,
    });

    const chapter: StructuralSection = {
      id: "ch-kn-1",
      kind: "main",
      role: "chapter",
      title: kannadaHeading,
      blocks: [
        {
          type: "paragraph",
          id: "p-kn-1",
          inlines: [{ type: "text", text: kannadaParagraph }],
        },
        {
          type: "paragraph",
          id: "p-kn-mixed",
          inlines: [
            { type: "text", text: mixedText },
            {
              type: "strong",
              children: [{ type: "text", text: " ಮುಖ್ಯ ಅಂಶ" }],
            },
          ],
        },
      ],
    };

    book.chapters = [chapter];

    const pkg = await buildEpubPackage(book);

    // 1. Check OPF preserves Kannada title and language
    const opf = String(
      pkg.files.find((f) => f.path === "EPUB/package.opf")?.content,
    );
    assert.match(opf, new RegExp(kannadaTitle));
    assert.match(opf, /<dc:language>kn<\/dc:language>/);
    assert.match(opf, /<dc:creator id="creator-1">ಕವಿ<\/dc:creator>/);

    // 2. Check Nav preserves Kannada titles
    const nav = String(
      pkg.files.find((f) => f.path === "EPUB/nav.xhtml")?.content,
    );
    assert.match(nav, new RegExp(kannadaHeading));
    assert.match(nav, /xml:lang="kn"/);
    assert.match(nav, /lang="kn"/);

    // 3. Check Chapter XHTML preserves exact Kannada characters as native UTF-8
    const chapterFile = pkg.files.find(
      (f) => f.path === "EPUB/text/ch_001.xhtml",
    );
    assert.ok(chapterFile);
    const xhtml = String(chapterFile.content);

    assert.match(xhtml, /xml:lang="kn"/);
    assert.match(xhtml, /lang="kn"/);
    assert.ok(
      xhtml.includes(kannadaHeading),
      "Heading must contain literal Kannada Unicode characters",
    );
    assert.ok(
      xhtml.includes(kannadaParagraph),
      "Paragraph must contain literal Kannada Unicode characters",
    );
    assert.ok(
      xhtml.includes(mixedText),
      "Mixed English/Kannada text must contain literal Unicode characters",
    );
    assert.match(xhtml, /<strong> ಮುಖ್ಯ ಅಂಶ<\/strong>/);

    // Ensure NO numeric character reference corruption (e.g. &#x0C85; or &#3205;)
    assert.doesNotMatch(
      xhtml,
      /&#x0C[0-9A-Fa-f]{2};/,
      "Must not escape Indic characters to hex entities",
    );
    assert.doesNotMatch(
      xhtml,
      /&#32[0-9]{2};/,
      "Must not escape Indic characters to decimal entities",
    );
  });

  it("safely escapes XML and HTML special characters in content and attributes", async () => {
    const book = createBook({
      title: "Tom & Jerry <Adventures> & \"Legends\"",
      authors: ["O'Connor & Sons"],
      language: "en",
      withOpeningChapter: false,
    });

    const chapter: StructuralSection = {
      id: "ch-special",
      kind: "main",
      role: "chapter",
      title: "Rock & Roll: A <Tale> of 'Glory'",
      blocks: [
        {
          type: "paragraph",
          id: "p-special",
          inlines: [
            {
              type: "text",
              text: "5 < 10 & 20 > 15; \"quotes\" and 'apostrophes'.",
            },
            {
              type: "link",
              href: "https://example.com/search?q=a&b=c&title=\"test\"",
              children: [{ type: "text", text: "Link with & and quotes" }],
            },
          ],
        },
      ],
    };

    book.chapters = [chapter];

    const pkg = await buildEpubPackage(book);
    assert.ok(pkg);

    // OPF escaping
    const opf = String(
      pkg.files.find((f) => f.path === "EPUB/package.opf")?.content,
    );
    assert.match(
      opf,
      /<dc:title id="title">Tom &amp; Jerry &lt;Adventures&gt; &amp; &quot;Legends&quot;<\/dc:title>/,
    );
    assert.match(
      opf,
      /<dc:creator id="creator-1">O&apos;Connor &amp; Sons<\/dc:creator>/,
    );

    // Chapter XHTML escaping
    const chapterXhtml = String(
      pkg.files.find((f) => f.path === "EPUB/text/ch_001.xhtml")?.content,
    );
    assert.match(
      chapterXhtml,
      /Rock &amp; Roll: A &lt;Tale&gt; of &apos;Glory&apos;/,
    );
    assert.match(
      chapterXhtml,
      /5 &lt; 10 &amp; 20 &gt; 15; &quot;quotes&quot; and &apos;apostrophes&apos;\./,
    );
    assert.match(
      chapterXhtml,
      /href="https:\/\/example\.com\/search\?q=a&amp;b=c&amp;title=&quot;test&quot;"/,
    );
  });

  it("strictly preserves Book Model immutability and causes zero reverse bleed", async () => {
    const book = createBook({
      title: "Immutability Test",
      language: "en",
    });

    // Deep freeze snapshot before building EPUB
    const snapshotBefore = JSON.stringify(book);

    const pkg = await buildEpubPackage(book);
    assert.ok(pkg);

    const snapshotAfter = JSON.stringify(book);
    assert.equal(
      snapshotBefore,
      snapshotAfter,
      "Canonical Book Model must not be mutated",
    );

    // Explicit check that no EPUB packaging keys were injected
    const rawBook = book as unknown as Record<string, unknown>;
    assert.equal(rawBook["manifest"], undefined);
    assert.equal(rawBook["spine"], undefined);
    assert.equal(rawBook["opf"], undefined);
    assert.equal(rawBook["container"], undefined);
    assert.equal(rawBook["nav"], undefined);
    assert.equal(rawBook["ncx"], undefined);
  });

  it("guarantees deterministic output without relying on runtime system clock", async () => {
    const book = createBook({
      title: "Determinism Verification",
      authors: ["Fixed Author"],
      language: "en",
      withOpeningChapter: true,
    });
    book.metadata.publishedAt = "2026-06-01T00:00:00Z";

    // Run 1
    const pkg1 = await buildEpubPackage(book);

    // Run 2 (without passing explicit modifiedDate, verifying no clock dependency)
    const pkg2 = await buildEpubPackage(book);

    assert.equal(pkg1.files.length, pkg2.files.length);
    for (let i = 0; i < pkg1.files.length; i++) {
      const file1 = pkg1.files[i]!;
      const file2 = pkg2.files[i]!;
      assert.equal(file1.path, file2.path);
      assert.equal(file1.mediaType, file2.mediaType);
      assert.equal(String(file1.content), String(file2.content));
    }

    assert.deepEqual(pkg1.manifest, pkg2.manifest);
    assert.deepEqual(pkg1.spine, pkg2.spine);
    assert.deepEqual(pkg1.metadata, pkg2.metadata);
  });

  it("handles navigation and landmarks without generating NCX by default", async () => {
    const book = createBook({
      title: "Navigation & Landmarks Book",
      language: "en",
      withOpeningChapter: false,
    });

    // Add front matter title-page
    book.frontMatter = [
      {
        id: "sec-front-tp",
        kind: "front",
        role: "title-page",
        title: "Title Page",
        blocks: [
          {
            type: "paragraph",
            id: "p-tp",
            inlines: [{ type: "text", text: "Title" }],
          },
        ],
      },
    ];

    // Add main chapter
    book.chapters = [
      {
        id: "sec-main-ch1",
        kind: "main",
        role: "chapter",
        title: "Chapter One",
        blocks: [
          {
            type: "paragraph",
            id: "p-c1",
            inlines: [{ type: "text", text: "Story starts here." }],
          },
        ],
      },
    ];

    const pkg = await buildEpubPackage(book);

    // 1. Navigation document check
    const navFile = pkg.files.find((f) => f.path === "EPUB/nav.xhtml");
    assert.ok(navFile);
    const nav = String(navFile.content);

    // TOC entries
    assert.match(nav, /<nav epub:type="toc" id="toc" role="doc-toc">/);
    assert.match(nav, /<a href="text\/front_001\.xhtml">Title Page<\/a>/);
    assert.match(nav, /<a href="text\/ch_001\.xhtml">Chapter One<\/a>/);

    // Landmarks supported by actual Book Model semantics
    assert.match(nav, /<nav epub:type="landmarks" id="landmarks" hidden="">/);
    assert.match(
      nav,
      /<a epub:type="titlepage" href="text\/front_001\.xhtml">Title Page<\/a>/,
    );
    assert.match(
      nav,
      /<a epub:type="bodymatter" href="text\/ch_001\.xhtml">Chapter One<\/a>/,
    );

    // 2. NO NCX anywhere
    const ncxFile = pkg.files.find((f) => f.path.includes("ncx"));
    assert.equal(ncxFile, undefined, "toc.ncx must not be generated by default");

    const ncxManifest = pkg.manifest.find(
      (m) => m.id.includes("ncx") || m.href.includes("ncx"),
    );
    assert.equal(ncxManifest, undefined, "NCX must not be listed in manifest");

    const opf = String(
      pkg.files.find((f) => f.path === "EPUB/package.opf")?.content,
    );
    assert.doesNotMatch(
      opf,
      /toc="ncx"/,
      "Spine must not declare toc attribute for NCX",
    );
  });

  it("explicitly and deterministically rejects Book containing unsupported image blocks", async () => {
    const book = createBook({
      title: "Book With Image",
      language: "en",
      withOpeningChapter: false,
    });

    book.chapters = [
      {
        id: "ch-img",
        kind: "main",
        role: "chapter",
        title: "Chapter With Image",
        blocks: [
          {
            type: "paragraph",
            id: "p-before",
            inlines: [{ type: "text", text: "Before image." }],
          },
          {
            type: "image",
            id: "img-1",
            assetId: "asset-cover-art",
            caption: [{ type: "text", text: "Cover illustration" }],
          },
        ],
      },
    ];

    await assert.rejects(
      async () => await buildEpubPackage(book),
      (err: unknown) => {
        assert.ok(
          err instanceof AssetValidationError ||
          err instanceof AssetResolutionError ||
          err instanceof UnsupportedContentError,
          "Must reject unbundled/unresolved image blocks",
        );
        return true;
      },
    );
  });

  it("successfully packages image blocks when matching Book.assets and AssetResolver are provided via buildEpubPackage", async () => {
    const book = createBook({
      title: "Book With Image Package",
      language: "en",
      withOpeningChapter: false,
    });

    book.assets = [
      {
        id: "asset-cover-art",
        kind: "image",
        fileName: "cover.png",
        mediaType: "image/png",
        altText: "Cover illustration",
        licence: "CC0",
      },
    ];

    book.chapters = [
      {
        id: "ch-img",
        kind: "main",
        role: "chapter",
        title: "Chapter With Image",
        blocks: [
          {
            type: "image",
            id: "img-1",
            assetId: "asset-cover-art",
            caption: [{ type: "text", text: "Cover illustration" }],
          },
        ],
      },
    ];

    const resolver: AssetResolver = {
      resolve: async () =>
        Buffer.from(
          "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
          "base64",
        ),
    };

    const pkg = await buildEpubPackage(book, { assetResolver: resolver });
    assert.ok(pkg.files.some((f) => f.path === "EPUB/images/asset-cover-art.png"));
    assert.ok(pkg.manifest.some((m) => m.href === "images/asset-cover-art.png"));
  });
});

describe("@openbook/epub: EPUB 3.3 Engine Gate 2 (Deterministic OCF ZIP Packaging)", () => {
  it("produces valid, non-empty EPUB Uint8Array binary via buildEpub", async () => {
    const book = createBook({
      title: "Gate 2 Binary Verification",
      authors: ["Author A"],
      language: "en",
    });

    const epubBytes = await buildEpub(book);
    assert.ok(epubBytes instanceof Uint8Array);
    assert.ok(epubBytes.length > 500, "EPUB binary must have substantial content");
  });

  it("enforces strict OCF mimetype requirements on the raw ZIP binary", async () => {
    const book = createBook({
      title: "Mimetype OCF Verification",
      language: "en",
    });

    const epubBytes = await buildEpub(book);

    // 1. Magic number: PK\x03\x04 (0x50, 0x4B, 0x03, 0x04)
    assert.equal(epubBytes[0], 0x50);
    assert.equal(epubBytes[1], 0x4b);
    assert.equal(epubBytes[2], 0x03);
    assert.equal(epubBytes[3], 0x04);

    // 2. Compression method: bytes 8-9 must be 0 (STORE / uncompressed)
    const compressionMethod = epubBytes[8]! | (epubBytes[9]! << 8);
    assert.equal(compressionMethod, 0, "mimetype must be uncompressed (STORE)");

    // 3. Filename length: bytes 26-27 must be 8 ("mimetype")
    const filenameLen = epubBytes[26]! | (epubBytes[27]! << 8);
    assert.equal(filenameLen, 8);

    // 4. Extra field length: bytes 28-29 must be 0 (no extra field on mimetype)
    const extraFieldLen = epubBytes[28]! | (epubBytes[29]! << 8);
    assert.equal(extraFieldLen, 0, "mimetype entry must not have an extra field");

    // 5. Filename: bytes 30-37 must be "mimetype"
    const filename = new TextDecoder("ascii").decode(epubBytes.slice(30, 38));
    assert.equal(filename, "mimetype");

    // 6. Data: bytes 38-57 must be "application/epub+zip"
    const content = new TextDecoder("ascii").decode(epubBytes.slice(38, 58));
    assert.equal(content, "application/epub+zip");
  });

  it("verifies ZIP readability and extracted OCF package structure", async () => {
    const book = createBook({
      title: "Extraction Test Book",
      authors: ["Extractor"],
      language: "en",
    });

    const epubBytes = await buildEpub(book);
    const unzipped = unzipSync(epubBytes);

    // Verify all core files are readable in the archive
    assert.ok(unzipped["mimetype"], "mimetype must exist in archive");
    assert.ok(
      unzipped["META-INF/container.xml"],
      "META-INF/container.xml must exist in archive",
    );
    assert.ok(
      unzipped["EPUB/package.opf"],
      "EPUB/package.opf must exist in archive",
    );
    assert.ok(
      unzipped["EPUB/nav.xhtml"],
      "EPUB/nav.xhtml must exist in archive",
    );
    assert.ok(
      unzipped["EPUB/styles/openbook.css"],
      "EPUB/styles/openbook.css must exist in archive",
    );
    assert.ok(
      unzipped["EPUB/text/ch_001.xhtml"],
      "EPUB/text/ch_001.xhtml must exist in archive",
    );

    // Check mimetype content
    assert.equal(
      new TextDecoder().decode(unzipped["mimetype"]),
      "application/epub+zip",
    );
  });

  it("verifies extracted container.xml correctly references EPUB/package.opf", async () => {
    const book = createBook({ title: "Container Reference Test", language: "en" });
    const epubBytes = await buildEpub(book);
    const unzipped = unzipSync(epubBytes);

    const containerXml = new TextDecoder().decode(
      unzipped["META-INF/container.xml"],
    );
    assert.match(containerXml, /full-path="EPUB\/package\.opf"/);
    assert.match(containerXml, /media-type="application\/oebps-package\+xml"/);
  });

  it("guarantees byte-for-byte deterministic output across repeated builds", async () => {
    const book = createBook({
      title: "Byte Determinism Book",
      authors: ["Deterministic Author"],
      language: "en",
      withOpeningChapter: true,
    });
    book.metadata.publishedAt = "2026-06-01T00:00:00Z";

    const b1 = await buildEpub(book);
    const b2 = await buildEpub(book);

    assert.equal(b1.length, b2.length);
    assert.equal(
      Buffer.from(b1).equals(Buffer.from(b2)),
      true,
      "buildEpub must yield byte-for-byte identical binary output",
    );
  });

  it("guarantees deterministic output with explicit modifiedDate without system clock", async () => {
    const book = createBook({
      title: "Explicit Date Determinism",
      language: "en",
    });

    const fixedDate = new Date("2026-07-15T14:30:00Z");

    const b1 = await buildEpub(book, { modifiedDate: fixedDate });
    const b2 = await buildEpub(book, { modifiedDate: fixedDate });

    assert.equal(Buffer.from(b1).equals(Buffer.from(b2)), true);
  });

  it("produces distinct binary outputs for different timestamps", async () => {
    const book = createBook({
      title: "Distinct Timestamps Test",
      language: "en",
    });

    const b1 = await buildEpub(book, { modifiedDate: "2026-01-01T00:00:00Z" });
    const b2 = await buildEpub(book, { modifiedDate: "2026-02-01T00:00:00Z" });

    assert.equal(
      Buffer.from(b1).equals(Buffer.from(b2)),
      false,
      "Different timestamps must produce distinct binary outputs",
    );
  });

  it("normalizes Date objects so local getters match UTC components for fflate DOS serialization", () => {
    const isoString = "2026-07-15T14:30:45Z";
    const normalized = normalizeDateForZip(isoString);
    assert.equal(normalized.getFullYear(), 2026);
    assert.equal(normalized.getMonth(), 6); // July is index 6
    assert.equal(normalized.getDate(), 15);
    assert.equal(normalized.getHours(), 14);
    assert.equal(normalized.getMinutes(), 30);
    assert.equal(normalized.getSeconds(), 45);

    // Also with Date input
    const dateObj = new Date("2026-11-20T08:15:22Z");
    const normalizedFromObj = normalizeDateForZip(dateObj);
    assert.equal(normalizedFromObj.getFullYear(), 2026);
    assert.equal(normalizedFromObj.getMonth(), 10); // November is index 10
    assert.equal(normalizedFromObj.getDate(), 20);
    assert.equal(normalizedFromObj.getHours(), 8);
    assert.equal(normalizedFromObj.getMinutes(), 15);
    assert.equal(normalizedFromObj.getSeconds(), 22);

    // Fallback date
    const fallback = normalizeDateForZip(undefined);
    assert.equal(fallback.getFullYear(), 2026);
    assert.equal(fallback.getMonth(), 0);
    assert.equal(fallback.getDate(), 1);
    assert.equal(fallback.getHours(), 0);
    assert.equal(fallback.getMinutes(), 0);
    assert.equal(fallback.getSeconds(), 0);
  });

  it("enforces that ZIP entry MS-DOS timestamp bytes represent exact UTC values independent of host timezone", async () => {
    const book = createBook({
      title: "MS-DOS Byte Check",
      language: "en",
    });

    const epubBytes = await buildEpub(book, { modifiedDate: "2026-01-01T00:00:00Z" });
    // In local file header for the first entry ("mimetype"):
    // Offset 0..3: Signature 0x04034b50 (PK\x03\x04)
    // Offset 10..11: Last mod file time (little-endian uint16)
    // Offset 12..13: Last mod file date (little-endian uint16)
    // For 2026-01-01 00:00:00:
    // Time: (0 << 11) | (0 << 5) | 0 = 0 -> [0x00, 0x00]
    // Date: ((2026 - 1980) << 9) | (1 << 5) | 1 = (46 << 9) | 32 | 1 = 23585 = 0x5c21 -> [0x21, 0x5c] (33, 92)
    assert.equal(epubBytes[0], 0x50);
    assert.equal(epubBytes[1], 0x4b);
    assert.equal(epubBytes[2], 0x03);
    assert.equal(epubBytes[3], 0x04);
    assert.equal(epubBytes[10], 0x00, "Time byte 0 must be 0 for 00:00:00 UTC");
    assert.equal(epubBytes[11], 0x00, "Time byte 1 must be 0 for 00:00:00 UTC");
    assert.equal(epubBytes[12], 0x21, "Date byte 0 must be 0x21 (33) for 2026-01-01");
    assert.equal(epubBytes[13], 0x5c, "Date byte 1 must be 0x5c (92) for 2026-01-01");
  });

  it("verifies byte-for-byte binary determinism across different simulated host timezones via subprocess", () => {
    const timezones = [
      "UTC",
      "Asia/Singapore",
      "America/New_York",
      "Europe/London",
      "Asia/Kolkata",
      "Pacific/Auckland",
    ];

    const book = createBook({
      title: "Cross TZ Determinism",
      language: "en",
    });
    const bookJson = JSON.stringify(book);
    const indexJsUrl = pathToFileURL(path.join(__dirname, "index.js")).href;
    const childScript = `
      import { buildEpub } from "${indexJsUrl}";
      const book = JSON.parse(process.argv[1]);
      const bytes = await buildEpub(book, { modifiedDate: "2026-01-01T00:00:00Z" });
      process.stdout.write(Buffer.from(bytes).toString("hex"));
    `;

    const outputs = new Set<string>();
    for (const tz of timezones) {
      const hex = execFileSync(
        process.execPath,
        ["--input-type=module", "-e", childScript, bookJson],
        {
          cwd: rootDir,
          env: { ...process.env, TZ: tz },
          encoding: "utf-8",
        },
      ).trim();
      outputs.add(hex);
    }

    assert.equal(
      outputs.size,
      1,
      `Expected identical binary output across all timezones, but got ${outputs.size} distinct outputs`,
    );
  });

  it("preserves Kannada and mixed Unicode text intact through the complete ZIP round-trip", async () => {
    const kannadaTitle = "ಕನ್ನಡ ಕಾವ್ಯ ಪ್ರಪಂಚ";
    const kannadaBody = "ಕನ್ನಡ ಸಾಹಿತ್ಯವು ಸಾವಿರಾರು ವರ್ಷಗಳ ಇತಿಹಾಸವನ್ನು ಹೊಂದಿದೆ.";
    const mixedBody = "OpenBook ತಂತ್ರಜ್ಞಾನ ಡಿಜಿಟಲ್ ಮುದ್ರಣಕ್ಕೆ ಸಹಾಯಕ.";

    const book = createBook({
      title: kannadaTitle,
      authors: ["ಕನ್ನಡ ಲೇಖಕ"],
      language: "kn",
      withOpeningChapter: false,
    });

    book.chapters = [
      {
        id: "ch-kn-zip",
        kind: "main",
        role: "chapter",
        title: "ಅಧ್ಯಾಯ ೧",
        blocks: [
          {
            type: "paragraph",
            id: "p-kn-1",
            inlines: [{ type: "text", text: kannadaBody }],
          },
          {
            type: "paragraph",
            id: "p-kn-2",
            inlines: [{ type: "text", text: mixedBody }],
          },
        ],
      },
    ];

    const epubBytes = await buildEpub(book);
    const unzipped = unzipSync(epubBytes);

    const xhtmlContent = new TextDecoder("utf-8").decode(
      unzipped["EPUB/text/ch_001.xhtml"],
    );
    assert.ok(
      xhtmlContent.includes("ಅಧ್ಯಾಯ ೧"),
      "Extracted XHTML must contain literal chapter title in Kannada",
    );
    assert.ok(
      xhtmlContent.includes(kannadaBody),
      "Extracted XHTML must contain literal body in Kannada",
    );
    assert.ok(
      xhtmlContent.includes(mixedBody),
      "Extracted XHTML must contain mixed Kannada/English text",
    );

    const opfContent = new TextDecoder("utf-8").decode(
      unzipped["EPUB/package.opf"],
    );
    assert.ok(
      opfContent.includes(kannadaTitle),
      "Extracted OPF must contain literal Kannada book title",
    );
    assert.ok(
      opfContent.includes("ಕನ್ನಡ ಲೇಖಕ"),
      "Extracted OPF must contain literal Kannada author name",
    );
  });

  it("preserves XML and HTML escaping through ZIP extraction without corruption", async () => {
    const book = createBook({
      title: "Tom & Jerry <Adventures> & \"Legends\"",
      authors: ["O'Connor & Sons"],
      language: "en",
      withOpeningChapter: false,
    });

    book.chapters = [
      {
        id: "ch-escape",
        kind: "main",
        role: "chapter",
        title: "Rock & Roll <Tales>",
        blocks: [
          {
            type: "paragraph",
            id: "p-esc",
            inlines: [{ type: "text", text: "5 < 10 & 20 > 15; 'quotes'." }],
          },
        ],
      },
    ];

    const epubBytes = await buildEpub(book);
    const unzipped = unzipSync(epubBytes);

    const xhtmlContent = new TextDecoder("utf-8").decode(
      unzipped["EPUB/text/ch_001.xhtml"],
    );
    assert.match(xhtmlContent, /Rock &amp; Roll &lt;Tales&gt;/);
    assert.match(xhtmlContent, /5 &lt; 10 &amp; 20 &gt; 15; &apos;quotes&apos;\./);
  });

  it("verifies no NCX file or references exist in the ZIP archive", async () => {
    const book = createBook({ title: "No NCX Verification", language: "en" });
    const epubBytes = await buildEpub(book);
    const unzipped = unzipSync(epubBytes);

    const paths = Object.keys(unzipped);
    const hasNcxFile = paths.some((p) => p.toLowerCase().includes("ncx"));
    assert.equal(hasNcxFile, false, "No .ncx file should exist in the archive");

    const opfContent = new TextDecoder("utf-8").decode(
      unzipped["EPUB/package.opf"],
    );
    assert.doesNotMatch(
      opfContent,
      /toc="ncx"/,
      "package.opf spine must not declare toc='ncx'",
    );
  });

  it("retains deterministic rejection of Books containing unsupported content blocks via buildEpub", async () => {
    const book = createBook({
      title: "Book With Unsupported Block",
      language: "en",
      withOpeningChapter: false,
    });

    book.chapters = [
      {
        id: "ch-audio",
        kind: "main",
        role: "chapter",
        title: "Chapter With Audio",
        blocks: [
          {
            type: "audio" as any,
            id: "audio-reject",
          } as any,
        ],
      },
    ];

    await assert.rejects(
      async () => buildEpub(book),
      (err: unknown) => {
        assert.ok(err instanceof UnsupportedContentError);
        assert.equal(err.blockType, "audio");
        assert.equal(err.blockId, "audio-reject");
        return true;
      },
    );
  });

  it("verifies that Books containing image blocks fail deterministically when asset requirements are unresolved or missing via buildEpub", async () => {
    const book = createBook({
      title: "Book With Unresolved Image",
      language: "en",
      withOpeningChapter: false,
    });

    book.chapters = [
      {
        id: "ch-img",
        kind: "main",
        role: "chapter",
        title: "Chapter With Image",
        blocks: [
          {
            type: "image",
            id: "img-reject",
            assetId: "cover-art",
            caption: [],
          },
        ],
      },
    ];

    // Missing AssetResolver
    await assert.rejects(
      async () => buildEpub(book),
      (err: unknown) => {
        assert.ok(err instanceof AssetResolutionError);
        assert.equal(err.code, "MISSING_RESOLVER");
        return true;
      },
    );

    // Missing asset in Book.assets even with resolver
    const dummyResolver: AssetResolver = {
      resolve: async () => new Uint8Array([1, 2, 3]),
    };
    await assert.rejects(
      async () => buildEpub(book, { assetResolver: dummyResolver }),
      (err: unknown) => {
        assert.ok(err instanceof AssetValidationError);
        assert.equal(err.code, "MISSING_ASSET_REFERENCE");
        assert.equal(err.assetId, "cover-art");
        return true;
      },
    );
  });

  it("verifies that Books containing image blocks succeed via buildEpub when matching Book.assets and AssetResolver are provided", async () => {
    const pngBytes = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64",
    );

    const book = createBook({
      title: "Book With Valid Image via buildEpub",
      language: "en",
      withOpeningChapter: false,
    });

    book.assets = [
      {
        id: "cover-art",
        kind: "image",
        fileName: "cover.png",
        mediaType: "image/png",
        altText: "Cover Art",
        licence: "CC0",
      },
    ];

    book.chapters = [
      {
        id: "ch-img",
        kind: "main",
        role: "chapter",
        title: "Chapter With Image",
        blocks: [
          {
            type: "image",
            id: "img-ok",
            assetId: "cover-art",
            caption: [{ type: "text", text: "Cover caption" }],
          },
        ],
      },
    ];

    const resolver: AssetResolver = {
      resolve: async (asset) => {
        if (asset.id === "cover-art") return pngBytes;
        throw new Error("Unknown asset");
      },
    };

    const epubBytes = await buildEpub(book, { assetResolver: resolver });
    assert.ok(epubBytes instanceof Uint8Array);
    assert.ok(epubBytes.length > 500);

    const unzipped = unzipSync(epubBytes);
    assert.ok(unzipped["EPUB/images/cover-art.png"]);
    assert.deepEqual(
      new Uint8Array(unzipped["EPUB/images/cover-art.png"]),
      new Uint8Array(pngBytes),
    );

    const xhtml = new TextDecoder("utf-8").decode(
      unzipped["EPUB/text/ch_001.xhtml"],
    );
    assert.ok(xhtml.includes('<figure id="img-ok">'));
    assert.ok(xhtml.includes('<img src="../images/cover-art.png" alt="Cover Art" />'));
    assert.ok(xhtml.includes("<figcaption>Cover caption</figcaption>"));
  });

  it("buildEpubArchive consumes EpubPackage only and does not require Book", () => {
    // Manually construct an EpubPackage without any Book instance
    const manualPkg = {
      files: [
        {
          path: "mimetype",
          mediaType: "text/plain",
          content: "application/epub+zip",
        },
        {
          path: "META-INF/container.xml",
          mediaType: "application/xml",
          content:
            '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="EPUB/package.opf" media-type="application/oebps-package+xml"/></rootfiles></container>',
        },
        {
          path: "EPUB/package.opf",
          mediaType: "application/oebps-package+xml",
          content:
            '<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">test</dc:identifier><dc:title>T</dc:title><dc:language>en</dc:language><meta property="dcterms:modified">2026-01-01T00:00:00Z</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/></manifest><spine></spine></package>',
        },
        {
          path: "EPUB/nav.xhtml",
          mediaType: "application/xhtml+xml",
          content:
            '<?xml version="1.0"?><!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>N</title></head><body><nav epub:type="toc" id="toc"><ol><li><a href="nav.xhtml">N</a></li></ol></nav></body></html>',
        },
      ],
      metadata: {
        title: "T",
        language: "en",
        identifier: "test",
        modified: "2026-01-01T00:00:00Z",
      },
      manifest: [],
      spine: [],
    };

    const zipBytes = buildEpubArchive(manualPkg);
    assert.ok(zipBytes instanceof Uint8Array);
    assert.ok(zipBytes.length > 0);

    const unzipped = unzipSync(zipBytes);
    assert.equal(
      new TextDecoder().decode(unzipped["mimetype"]),
      "application/epub+zip",
    );
  });

  it(
    "validates generated .epub with official EPUBCheck 5.3.0 and achieves zero errors and zero warnings",
    { skip: !hasSpikeRuntime },
    async () => {
      const book = createBook({
        title: "Official EPUBCheck Conformance Book",
        authors: ["OpenBook Validation Team"],
        language: "en",
        withOpeningChapter: false,
      });
      book.metadata.identifier =
        "urn:uuid:7b2432e1-4c12-4217-a021-998877665544";
      book.metadata.publishedAt = "2026-01-01T00:00:00Z";
      book.metadata.publisher = "OpenBook Press";
      book.metadata.description =
        "Conformance fixture for EPUB 3.3 Engine Gate 2.";

      // Front matter: Title Page
      book.frontMatter = [
        {
          id: "sec-front-tp",
          kind: "front",
          role: "title-page",
          title: "Title Page",
          blocks: [
            {
              type: "paragraph",
              id: "p-tp-1",
              inlines: [
                {
                  type: "text",
                  text: "Official EPUBCheck Conformance Publication",
                },
              ],
            },
          ],
        },
      ];

      // Chapter: Formatted story with headings, paragraphs, blockquotes, lists, links
      book.chapters = [
        {
          id: "sec-main-ch1",
          kind: "main",
          role: "chapter",
          title: "First Conformance Chapter",
          blocks: [
            {
              type: "heading",
              id: "h-c1-1",
              level: 2,
              inlines: [{ type: "text", text: "Overview of Conformance" }],
            },
            {
              type: "paragraph",
              id: "p-c1-1",
              inlines: [
                {
                  type: "text",
                  text: "This document is generated by OpenBook's pure TypeScript EPUB 3.3 engine. It contains ",
                },
                {
                  type: "emphasis",
                  children: [{ type: "text", text: "emphasized text" }],
                },
                { type: "text", text: " and " },
                {
                  type: "strong",
                  children: [{ type: "text", text: "strong assertions" }],
                },
                { type: "text", text: "." },
              ],
            },
            {
              type: "quote",
              id: "q-c1-1",
              inlines: [
                {
                  type: "text",
                  text: "Standards compliance is the foundation of durable digital books.",
                },
              ],
            },
            {
              type: "list",
              id: "list-c1-1",
              ordered: true,
              items: [
                [{ type: "text", text: "Deterministic OCF ZIP layout" }],
                [{ type: "text", text: "Semantic XHTML5 markup" }],
                [{ type: "text", text: "Accessible navigation" }],
              ],
            },
          ],
        },
      ];

      const epubBytes = await buildEpub(book);

      const tempDir = await fs.mkdtemp(
        path.join(os.tmpdir(), "openbook-gate2-test-"),
      );
      const tempEpubPath = path.join(tempDir, "conformance-test.epub");

      try {
        await fs.writeFile(tempEpubPath, epubBytes);

        const adapter = new EpubCheckSubprocessAdapter({
          javaExecutablePath: javaExe,
          epubcheckJarPath: epubcheckJar,
        });

        const report = await adapter.validateEpub(tempEpubPath);

        assert.equal(report.validatorName, "EPUBCheck");
        assert.equal(report.validatorVersion, "5.3.0");
        assert.equal(
          report.isValid,
          true,
          `EPUBCheck reported errors: ${JSON.stringify(report.messages)}`,
        );
        assert.equal(
          report.summary.totalErrors,
          0,
          `Expected 0 errors, got ${report.summary.totalErrors}`,
        );
        assert.equal(
          report.summary.totalWarnings,
          0,
          `Expected 0 warnings, got ${report.summary.totalWarnings}`,
        );
        assert.equal(report.summary.totalFatal, 0);
      } finally {
        await fs.rm(tempDir, { recursive: true, force: true });
      }
    },
  );

  describe("EPUB 3.3 Engine Gate 3 (Asset & Resource Packaging - Images)", () => {
    const PNG_BYTES = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64",
    );
    const GIF_BYTES = Buffer.from(
      "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
      "base64",
    );
    const SVG_BYTES = new TextEncoder().encode(
      '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="red"/></svg>',
    );
    const WEBP_BYTES = Buffer.from(
      "UklGRkAAAABXRUJQVlA4WAoAAAAQAAAAAQAAAAEAAQUxQz0AAAAAAAAAAABWUDggGAAAADABAJ0BKgEAAQAAAP4AAA3AAP7/twAAAA==",
      "base64",
    );
    const JPEG_BYTES = Buffer.from(
      "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=",
      "base64",
    );

    const createTestAsset = (
      id: string,
      mediaType: string,
      overrides: Partial<AssetRef> = {},
    ): AssetRef => ({
      id,
      kind: "image",
      mediaType,
      fileName: `${id}.dat`,
      altText: overrides.altText ?? "",
      licence: "CC0",
      ...overrides,
    });

    const createMemoryResolver = (
      assetMap: Record<string, Uint8Array>,
    ): AssetResolver => ({
      resolve: async (asset) => {
        const data = assetMap[asset.id];
        if (!data) {
          throw new Error(`Asset not found: ${asset.id}`);
        }
        return data;
      },
    });

    it("packages individual image formats (JPEG, PNG, SVG, WebP, GIF) with canonical paths and manifest entries", async () => {
      const formats: Array<{
        ext: string;
        mime: string;
        bytes: Uint8Array;
      }> = [
        { ext: "jpg", mime: "image/jpeg", bytes: JPEG_BYTES },
        { ext: "png", mime: "image/png", bytes: PNG_BYTES },
        { ext: "svg", mime: "image/svg+xml", bytes: SVG_BYTES },
        { ext: "webp", mime: "image/webp", bytes: WEBP_BYTES },
        { ext: "gif", mime: "image/gif", bytes: GIF_BYTES },
      ];

      for (const fmt of formats) {
        const assetId = `test-img-${fmt.ext}`;
        const book = createBook({
          title: `Book with ${fmt.ext.toUpperCase()}`,
          language: "en",
          withOpeningChapter: false,
        });

        book.assets = [
          createTestAsset(assetId, fmt.mime, {
            altText: `Test ${fmt.ext} image`,
          }),
        ];

        book.chapters = [
          {
            id: "ch1",
            kind: "main",
            role: "chapter",
            title: "Chapter 1",
            blocks: [
              {
                type: "image",
                id: `blk-${fmt.ext}`,
                assetId,
                caption: [{ type: "text", text: `Caption for ${fmt.ext}` }],
              },
            ],
          },
        ];

        const resolver = createMemoryResolver({ [assetId]: fmt.bytes });
        const pkg = await buildEpubPackage(book, { assetResolver: resolver });

        // Verify package files
        const expectedPath = `EPUB/images/${assetId}.${fmt.ext}`;
        const imgFile = pkg.files.find((f) => f.path === expectedPath);
        assert.ok(imgFile, `Expected file ${expectedPath} in package files`);
        assert.equal(imgFile.mediaType, fmt.mime);
        assert.deepEqual(imgFile.content, fmt.bytes);

        // Verify manifest entry
        const manifestItem = pkg.manifest.find(
          (m) => m.href === `images/${assetId}.${fmt.ext}`,
        );
        assert.ok(manifestItem, `Expected manifest item for ${expectedPath}`);
        assert.equal(manifestItem.mediaType, fmt.mime);
        assert.equal(manifestItem.id, `img-${assetId}`);

        // Verify XHTML content
        const chFile = pkg.files.find((f) => f.path === "EPUB/text/ch_001.xhtml");
        assert.ok(chFile);
        const xhtml =
          typeof chFile.content === "string"
            ? chFile.content
            : new TextDecoder().decode(chFile.content);
        assert.ok(
          xhtml.includes(`<figure id="blk-${fmt.ext}">`),
          "Must render <figure>",
        );
        assert.ok(
          xhtml.includes(
            `<img src="../images/${assetId}.${fmt.ext}" alt="Test ${fmt.ext} image" />`,
          ),
          "Must render <img> with relative path and authoritative alt",
        );
        assert.ok(
          xhtml.includes(`<figcaption>Caption for ${fmt.ext}</figcaption>`),
          "Must render <figcaption>",
        );

        // Verify ZIP archive builds
        const epubBytes = await buildEpub(book, { assetResolver: resolver });
        const unzipped = unzipSync(epubBytes);
        assert.ok(unzipped[expectedPath], `ZIP must contain ${expectedPath}`);
        assert.deepEqual(
          new Uint8Array(unzipped[expectedPath]),
          new Uint8Array(fmt.bytes),
        );
      }
    });

    it("packages multiple images across sections and omits unreferenced assets", async () => {
      const book = createBook({
        title: "Multi-Image Book",
        language: "en",
        withOpeningChapter: false,
      });

      book.assets = [
        createTestAsset("fig-1", "image/png", { altText: "First figure" }),
        createTestAsset("fig-2", "image/jpeg", { altText: "Second figure" }),
        createTestAsset("unreferenced-img", "image/png", {
          altText: "Unreferenced figure",
        }),
      ];

      book.frontMatter = [
        {
          id: "intro",
          kind: "front",
          role: "introduction",
          title: "Introduction",
          blocks: [
            {
              type: "image",
              id: "img-intro",
              assetId: "fig-1",
              caption: [],
            },
          ],
        },
      ];

      book.chapters = [
        {
          id: "ch-main",
          kind: "main",
          role: "chapter",
          title: "Main Chapter",
          blocks: [
            {
              type: "image",
              id: "img-main",
              assetId: "fig-2",
              caption: [{ type: "text", text: "Main caption" }],
            },
          ],
        },
      ];

      const resolver = createMemoryResolver({
        "fig-1": PNG_BYTES,
        "fig-2": JPEG_BYTES,
        "unreferenced-img": PNG_BYTES,
      });

      const pkg = await buildEpubPackage(book, { assetResolver: resolver });

      // Referenced assets must exist in package files and OPF manifest
      assert.ok(pkg.files.some((f) => f.path === "EPUB/images/fig-1.png"));
      assert.ok(pkg.files.some((f) => f.path === "EPUB/images/fig-2.jpg"));
      assert.ok(pkg.manifest.some((m) => m.href === "images/fig-1.png"));
      assert.ok(pkg.manifest.some((m) => m.href === "images/fig-2.jpg"));

      // Unreferenced asset must NOT exist in package files or OPF manifest
      assert.ok(
        !pkg.files.some((f) => f.path.includes("unreferenced-img")),
        "Unreferenced asset must not be included in package files",
      );
      assert.ok(
        !pkg.manifest.some((m) => m.href.includes("unreferenced-img")),
        "Unreferenced asset must not be included in manifest",
      );

      // Spine must only contain text sections
      for (const spineId of pkg.spine) {
        assert.ok(
          spineId.startsWith("sec-"),
          "Spine must only reference section items",
        );
      }
    });

    it("emits a deterministic warning diagnostic when altText is missing or empty", async () => {
      const book = createBook({
        title: "Missing Alt Text Book",
        language: "en",
        withOpeningChapter: false,
      });

      book.assets = [
        createTestAsset("no-alt-img", "image/png", { altText: "" }),
      ];

      book.chapters = [
        {
          id: "ch1",
          kind: "main",
          role: "chapter",
          title: "Chapter 1",
          blocks: [
            {
              type: "image",
              id: "img-blk-1",
              assetId: "no-alt-img",
              caption: [],
            },
          ],
        },
      ];

      const diagnostics: PublishingDiagnostic[] = [];
      const resolver = createMemoryResolver({ "no-alt-img": PNG_BYTES });

      const pkg = await buildEpubPackage(book, {
        assetResolver: resolver,
        onDiagnostic: (d) => diagnostics.push(d),
      });

      assert.ok(pkg);
      assert.equal(diagnostics.length, 1);
      const diag = diagnostics[0];
      assert.ok(diag);
      assert.equal(diag.code, "MISSING_ALT_TEXT");
      assert.equal(diag.severity, "warning");
      assert.equal(diag.assetId, "no-alt-img");

      // HTML img alt must be empty string
      const chFile = pkg.files.find((f) => f.path === "EPUB/text/ch_001.xhtml");
      const xhtml =
        typeof chFile?.content === "string"
          ? chFile.content
          : new TextDecoder().decode(chFile?.content);
      assert.match(xhtml, /<img src="\.\.\/images\/no-alt-img\.png" alt="" \/>/);
    });

    it("generates semantic figure markup with Unicode/Kannada alt text and caption", async () => {
      const kannadaAlt = "ಚಿತ್ರ ವಿವರಣೆ - ಸುಂದರ ಪರಿಸರ";
      const kannadaCaption = "ಚಿತ್ರ ೧: ಕರ್ನಾಟಕದ ನಿಸರ್ಗ ಸೌಂದರ್ಯ";

      const book = createBook({
        title: "ಕನ್ನಡ ಚಿತ್ರ ಪುಸ್ತಕ",
        language: "kn",
        withOpeningChapter: false,
      });

      book.assets = [
        createTestAsset("kn-img", "image/png", { altText: kannadaAlt }),
      ];

      book.chapters = [
        {
          id: "ch-kn",
          kind: "main",
          role: "chapter",
          title: "ಅಧ್ಯಾಯ",
          blocks: [
            {
              type: "image",
              id: "img-kn-1",
              assetId: "kn-img",
              caption: [{ type: "text", text: kannadaCaption }],
            },
          ],
        },
      ];

      const resolver = createMemoryResolver({ "kn-img": PNG_BYTES });
      const epubBytes = await buildEpub(book, { assetResolver: resolver });
      const unzipped = unzipSync(epubBytes);

      const xhtml = new TextDecoder("utf-8").decode(
        unzipped["EPUB/text/ch_001.xhtml"],
      );
      assert.ok(xhtml.includes(kannadaAlt), "XHTML must preserve Kannada altText");
      assert.ok(
        xhtml.includes(kannadaCaption),
        "XHTML must preserve Kannada figcaption",
      );
      assert.ok(
        xhtml.includes('<figure id="img-kn-1">'),
        "Must render <figure>",
      );
      assert.ok(
        xhtml.includes(
          `<img src="../images/kn-img.png" alt="${kannadaAlt}" />`,
        ),
        "Must render <img> with correct src and alt",
      );
      assert.ok(
        xhtml.includes(`<figcaption>${kannadaCaption}</figcaption>`),
        "Must render <figcaption>",
      );
    });

    it("enforces deterministic error on missing asset reference", async () => {
      const book = createBook({
        title: "Missing Asset Ref Book",
        language: "en",
        withOpeningChapter: false,
      });

      book.assets = []; // No assets registered
      book.chapters = [
        {
          id: "ch1",
          kind: "main",
          role: "chapter",
          title: "Chapter",
          blocks: [
            {
              type: "image",
              id: "img-blk",
              assetId: "ghost-asset",
              caption: [],
            },
          ],
        },
      ];

      await assert.rejects(
        async () =>
          buildEpubPackage(book, {
            assetResolver: createMemoryResolver({}),
          }),
        (err: unknown) => {
          assert.ok(err instanceof AssetValidationError);
          assert.equal(err.code, "MISSING_ASSET_REFERENCE");
          assert.equal(err.assetId, "ghost-asset");
          return true;
        },
      );
    });

    it("enforces deterministic error on missing asset resolver when images exist", async () => {
      const book = createBook({
        title: "Missing Resolver Book",
        language: "en",
        withOpeningChapter: false,
      });

      book.assets = [
        createTestAsset("hero-img", "image/png", { altText: "Hero" }),
      ];

      book.chapters = [
        {
          id: "ch1",
          kind: "main",
          role: "chapter",
          title: "Chapter",
          blocks: [
            {
              type: "image",
              id: "img-hero",
              assetId: "hero-img",
              caption: [],
            },
          ],
        },
      ];

      await assert.rejects(
        async () => buildEpubPackage(book), // No assetResolver provided
        (err: unknown) => {
          assert.ok(err instanceof AssetResolutionError);
          assert.equal(err.code, "MISSING_RESOLVER");
          return true;
        },
      );
    });

    it("enforces deterministic error on duplicate asset IDs", async () => {
      const book = createBook({
        title: "Duplicate Asset ID Book",
        language: "en",
        withOpeningChapter: false,
      });

      book.assets = [
        createTestAsset("dup-id", "image/png", { altText: "First" }),
        createTestAsset("dup-id", "image/jpeg", { altText: "Duplicate" }),
      ];

      book.chapters = [
        {
          id: "ch1",
          kind: "main",
          role: "chapter",
          title: "Chapter",
          blocks: [
            {
              type: "image",
              id: "img-1",
              assetId: "dup-id",
              caption: [],
            },
          ],
        },
      ];

      const resolver = createMemoryResolver({ "dup-id": PNG_BYTES });

      await assert.rejects(
        async () => buildEpubPackage(book, { assetResolver: resolver }),
        (err: unknown) => {
          assert.ok(err instanceof AssetValidationError);
          assert.equal(err.code, "DUPLICATE_ASSET_ID");
          assert.equal(err.assetId, "dup-id");
          return true;
        },
      );
    });

    it("enforces deterministic error on unsupported media types and non-image kinds", async () => {
      const book = createBook({
        title: "Unsupported Media Type Book",
        language: "en",
        withOpeningChapter: false,
      });

      book.assets = [
        createTestAsset("pdf-asset", "application/pdf" as any, {
          altText: "PDF",
        }),
      ];

      book.chapters = [
        {
          id: "ch1",
          kind: "main",
          role: "chapter",
          title: "Chapter",
          blocks: [
            {
              type: "image",
              id: "img-pdf",
              assetId: "pdf-asset",
              caption: [],
            },
          ],
        },
      ];

      const resolver = createMemoryResolver({ "pdf-asset": PNG_BYTES });

      await assert.rejects(
        async () => buildEpubPackage(book, { assetResolver: resolver }),
        (err: unknown) => {
          assert.ok(err instanceof AssetValidationError);
          assert.equal(err.code, "UNSUPPORTED_MEDIA_TYPE");
          assert.equal(err.assetId, "pdf-asset");
          return true;
        },
      );

      // Non-image kind
      book.assets = [
        {
          id: "audio-asset",
          kind: "audio" as any,
          fileName: "audio.mp3",
          mediaType: "image/png",
          altText: "Audio",
          licence: "CC0",
        },
      ];
      const ch0 = book.chapters[0];
      assert.ok(ch0);
      ch0.blocks[0] = {
        type: "image",
        id: "img-aud",
        assetId: "audio-asset",
        caption: [],
      };

      await assert.rejects(
        async () => buildEpubPackage(book, { assetResolver: resolver }),
        (err: unknown) => {
          assert.ok(err instanceof AssetValidationError);
          assert.equal(err.code, "NON_IMAGE_ASSET_KIND");
          assert.equal(err.assetId, "audio-asset");
          return true;
        },
      );
    });

    it("enforces deterministic error on unsafe asset IDs (path traversal, control chars, drive letters)", async () => {
      const unsafeIds = [
        "../traversal",
        "..\\traversal",
        "/absolute/path",
        "C:\\windows\\system32",
        "foo\x00bar",
        "   ",
      ];

      for (const unsafeId of unsafeIds) {
        const book = createBook({
          title: "Unsafe ID Book",
          language: "en",
          withOpeningChapter: false,
        });

        book.assets = [
          createTestAsset(unsafeId, "image/png", { altText: "Unsafe" }),
        ];

        book.chapters = [
          {
            id: "ch1",
            kind: "main",
            role: "chapter",
            title: "Chapter",
            blocks: [
              {
                type: "image",
                id: "img-blk",
                assetId: unsafeId,
                caption: [],
              },
            ],
          },
        ];

        const resolver = createMemoryResolver({ [unsafeId]: PNG_BYTES });

        await assert.rejects(
          async () => buildEpubPackage(book, { assetResolver: resolver }),
          (err: unknown) => {
            assert.ok(err instanceof AssetValidationError);
            assert.equal(err.code, "UNSAFE_ASSET_ID");
            return true;
          },
          `Expected rejection for unsafe asset ID '${unsafeId}'`,
        );
      }
    });

    it("enforces deterministic error on resolver failure and empty asset bytes", async () => {
      const book = createBook({
        title: "Resolver Failure Book",
        language: "en",
        withOpeningChapter: false,
      });

      book.assets = [
        createTestAsset("fail-img", "image/png", { altText: "Failing" }),
      ];

      book.chapters = [
        {
          id: "ch1",
          kind: "main",
          role: "chapter",
          title: "Chapter",
          blocks: [
            {
              type: "image",
              id: "img-fail",
              assetId: "fail-img",
              caption: [],
            },
          ],
        },
      ];

      const failingResolver: AssetResolver = {
        resolve: async () => {
          throw new Error("Disk I/O failure");
        },
      };

      await assert.rejects(
        async () => buildEpubPackage(book, { assetResolver: failingResolver }),
        (err: unknown) => {
          assert.ok(err instanceof AssetResolutionError);
          assert.equal(err.code, "RESOLUTION_FAILED");
          assert.equal(err.assetId, "fail-img");
          assert.ok(err.message.includes("Disk I/O failure"));
          return true;
        },
      );

      // Empty byte payload
      const emptyResolver: AssetResolver = {
        resolve: async () => new Uint8Array(0),
      };

      await assert.rejects(
        async () => buildEpubPackage(book, { assetResolver: emptyResolver }),
        (err: unknown) => {
          assert.ok(err instanceof AssetResolutionError);
          assert.equal(err.code, "EMPTY_ASSET_DATA");
          assert.equal(err.assetId, "fail-img");
          return true;
        },
      );
    });

    it("enforces deterministic error on output-path collision", async () => {
      const book = createBook({
        title: "Path Collision Book",
        language: "en",
        withOpeningChapter: false,
      });

      book.assets = [
        createTestAsset("photo", "image/png", { altText: "Photo 1" }),
        createTestAsset("PHOTO", "image/png", { altText: "Photo 2" }),
      ];

      book.chapters = [
        {
          id: "ch1",
          kind: "main",
          role: "chapter",
          title: "Chapter",
          blocks: [
            {
              type: "image",
              id: "img-1",
              assetId: "photo",
              caption: [],
            },
            {
              type: "image",
              id: "img-2",
              assetId: "PHOTO",
              caption: [],
            },
          ],
        },
      ];

      const resolver = createMemoryResolver({
        photo: PNG_BYTES,
        PHOTO: PNG_BYTES,
      });

      await assert.rejects(
        async () => buildEpubPackage(book, { assetResolver: resolver }),
        (err: unknown) => {
          assert.ok(err instanceof AssetValidationError);
          assert.equal(err.code, "PATH_COLLISION");
          return true;
        },
      );
    });

    it("preserves byte-for-byte binary determinism across multiple builds with image assets", async () => {
      const book = createBook({
        title: "Deterministic Image Book",
        language: "en",
        withOpeningChapter: false,
      });

      book.assets = [
        createTestAsset("hero", "image/png", { altText: "Hero Image" }),
        createTestAsset("vector-art", "image/svg+xml", {
          altText: "SVG Vector",
        }),
      ];

      book.chapters = [
        {
          id: "ch1",
          kind: "main",
          role: "chapter",
          title: "Chapter 1",
          blocks: [
            {
              type: "image",
              id: "img-hero",
              assetId: "hero",
              caption: [{ type: "text", text: "Hero caption" }],
            },
            {
              type: "image",
              id: "img-svg",
              assetId: "vector-art",
              caption: [],
            },
          ],
        },
      ];

      const resolver = createMemoryResolver({
        hero: PNG_BYTES,
        "vector-art": SVG_BYTES,
      });

      const options = {
        assetResolver: resolver,
        modifiedDate: "2026-01-01T00:00:00Z",
      };

      const build1 = await buildEpub(book, options);
      const build2 = await buildEpub(book, options);
      const build3 = await buildEpub(book, options);

      assert.deepEqual(
        build1,
        build2,
        "Build 1 and Build 2 must be byte-for-byte identical",
      );
      assert.deepEqual(
        build2,
        build3,
        "Build 2 and Build 3 must be byte-for-byte identical",
      );
    });

    it("places image assets after text XHTML and before styles/other in deterministic archive order", async () => {
      const book = createBook({
        title: "Archive Order Book",
        language: "en",
        withOpeningChapter: false,
      });

      book.assets = [
        createTestAsset("img-b", "image/png", { altText: "B" }),
        createTestAsset("img-a", "image/jpeg", { altText: "A" }),
      ];

      book.chapters = [
        {
          id: "ch1",
          kind: "main",
          role: "chapter",
          title: "Chapter 1",
          blocks: [
            { type: "image", id: "blk-b", assetId: "img-b", caption: [] },
            { type: "image", id: "blk-a", assetId: "img-a", caption: [] },
          ],
        },
      ];

      const resolver = createMemoryResolver({
        "img-b": PNG_BYTES,
        "img-a": JPEG_BYTES,
      });

      const pkg = await buildEpubPackage(book, { assetResolver: resolver });

      // In files array, images must be sorted lexicographically: img-a.jpg before img-b.png
      const imageFiles = pkg.files.filter((f) =>
        f.path.startsWith("EPUB/images/"),
      );
      assert.equal(imageFiles.length, 2);
      const img0 = imageFiles[0];
      const img1 = imageFiles[1];
      assert.ok(img0);
      assert.ok(img1);
      assert.equal(img0.path, "EPUB/images/img-a.jpg");
      assert.equal(img1.path, "EPUB/images/img-b.png");

      // Verify ZIP entry ordering via Central Directory header inspection
      const epubBytes = await buildEpub(book, {
        assetResolver: resolver,
        modifiedDate: "2026-01-01T00:00:00Z",
      });

      // Extract ZIP entry paths in actual archive order
      const entryPaths: string[] = [];
      let offset = 0;
      while (offset < epubBytes.length - 4) {
        // Look for local file header signature PK\x03\x04 (0x04034b50)
        if (
          epubBytes[offset] === 0x50 &&
          epubBytes[offset + 1] === 0x4b &&
          epubBytes[offset + 2] === 0x03 &&
          epubBytes[offset + 3] === 0x04
        ) {
          const b26 = epubBytes[offset + 26];
          const b27 = epubBytes[offset + 27];
          const b28 = epubBytes[offset + 28];
          const b29 = epubBytes[offset + 29];
          const b18 = epubBytes[offset + 18];
          const b19 = epubBytes[offset + 19];
          const b20 = epubBytes[offset + 20];
          const b21 = epubBytes[offset + 21];
          if (
            b26 === undefined ||
            b27 === undefined ||
            b28 === undefined ||
            b29 === undefined ||
            b18 === undefined ||
            b19 === undefined ||
            b20 === undefined ||
            b21 === undefined
          ) {
            break;
          }
          const fnLen = b26 | (b27 << 8);
          const extraLen = b28 | (b29 << 8);
          const compSize = b18 | (b19 << 8) | (b20 << 16) | (b21 << 24);
          const fnBytes = epubBytes.subarray(offset + 30, offset + 30 + fnLen);
          const entryName = new TextDecoder().decode(fnBytes);
          entryPaths.push(entryName);
          offset += 30 + fnLen + extraLen + compSize;
        } else {
          offset++;
        }
      }

      // Verify mimetype is first
      assert.equal(entryPaths[0], "mimetype");
      // Verify META-INF/container.xml is second
      assert.equal(entryPaths[1], "META-INF/container.xml");
      // Verify EPUB/package.opf is third
      assert.equal(entryPaths[2], "EPUB/package.opf");
      // Verify EPUB/nav.xhtml is fourth
      assert.equal(entryPaths[3], "EPUB/nav.xhtml");

      // Find index of last EPUB/text/ file
      const lastTextIdx = entryPaths.reduce(
        (acc, p, idx) => (p.startsWith("EPUB/text/") ? idx : acc),
        -1,
      );
      assert.ok(lastTextIdx > 0, "Must have text files");

      // Find index of first and last EPUB/images/ file
      const firstImgIdx = entryPaths.findIndex((p) =>
        p.startsWith("EPUB/images/"),
      );
      const lastImgIdx = entryPaths.reduce(
        (acc, p, idx) => (p.startsWith("EPUB/images/") ? idx : acc),
        -1,
      );

      assert.ok(firstImgIdx > lastTextIdx, "Images must appear after text XHTML");
      assert.equal(entryPaths[firstImgIdx], "EPUB/images/img-a.jpg");
      assert.equal(entryPaths[lastImgIdx], "EPUB/images/img-b.png");
    });

    it(
      "validates generated multi-image EPUB (JPEG, PNG, SVG, WebP, GIF) with official EPUBCheck 5.3.0 and achieves zero errors and zero warnings",
      { skip: !hasSpikeRuntime },
      async () => {
        const book = createBook({
          title: "Gate 3 Multi-Image Conformance Publication",
          authors: ["OpenBook Conformance Team"],
          language: "en",
          withOpeningChapter: false,
        });

        book.metadata.identifier =
          "urn:uuid:8b3543f2-5d23-4328-b132-009988776655";
        book.metadata.publishedAt = "2026-01-01T00:00:00Z";
        book.metadata.publisher = "OpenBook Press";
        book.metadata.description =
          "EPUB 3.3 Engine Gate 3 Conformance fixture verifying image asset packaging.";

        // Register all 5 supported image formats
        book.assets = [
          createTestAsset("asset-png", "image/png", {
            altText: "PNG sample diagram",
          }),
          createTestAsset("asset-jpeg", "image/jpeg", {
            altText: "JPEG photographic sample",
          }),
          createTestAsset("asset-svg", "image/svg+xml", {
            altText: "SVG vector illustration",
          }),
          createTestAsset("asset-webp", "image/webp", {
            altText: "WebP high compression graphic",
          }),
          createTestAsset("asset-gif", "image/gif", {
            altText: "GIF graphic asset",
          }),
        ];

        // Chapter 1: Story with all 5 images and semantic figures
        book.chapters = [
          {
            id: "ch-gallery",
            kind: "main",
            role: "chapter",
            title: "Media Conformance Gallery",
            blocks: [
              {
                type: "heading",
                id: "h1-gal",
                level: 2,
                inlines: [{ type: "text", text: "Image Formats Conformance" }],
              },
              {
                type: "paragraph",
                id: "p1-gal",
                inlines: [
                  {
                    type: "text",
                    text: "The following figures demonstrate EPUB 3.3 Core Media Types packaging.",
                  },
                ],
              },
              {
                type: "image",
                id: "fig-png",
                assetId: "asset-png",
                caption: [
                  { type: "text", text: "Figure 1: Portable Network Graphics" },
                ],
              },
              {
                type: "image",
                id: "fig-jpeg",
                assetId: "asset-jpeg",
                caption: [
                  {
                    type: "text",
                    text: "Figure 2: Joint Photographic Experts Group",
                  },
                ],
              },
              {
                type: "image",
                id: "fig-svg",
                assetId: "asset-svg",
                caption: [
                  { type: "text", text: "Figure 3: Scalable Vector Graphics" },
                ],
              },
              {
                type: "image",
                id: "fig-webp",
                assetId: "asset-webp",
                caption: [
                  { type: "text", text: "Figure 4: WebP Next-Gen Image" },
                ],
              },
              {
                type: "image",
                id: "fig-gif",
                assetId: "asset-gif",
                caption: [
                  {
                    type: "text",
                    text: "Figure 5: Graphics Interchange Format",
                  },
                ],
              },
            ],
          },
        ];

        const resolver = createMemoryResolver({
          "asset-png": PNG_BYTES,
          "asset-jpeg": JPEG_BYTES,
          "asset-svg": SVG_BYTES,
          "asset-webp": WEBP_BYTES,
          "asset-gif": GIF_BYTES,
        });

        const epubBytes = await buildEpub(book, {
          assetResolver: resolver,
          modifiedDate: "2026-01-01T00:00:00Z",
        });

        const tempDir = await fs.mkdtemp(
          path.join(os.tmpdir(), "openbook-gate3-test-"),
        );
        const tempEpubPath = path.join(tempDir, "gate3-conformance-test.epub");

        try {
          await fs.writeFile(tempEpubPath, epubBytes);

          const adapter = new EpubCheckSubprocessAdapter({
            javaExecutablePath: javaExe,
            epubcheckJarPath: epubcheckJar,
          });

          const report = await adapter.validateEpub(tempEpubPath);

          assert.equal(report.validatorName, "EPUBCheck");
          assert.equal(report.validatorVersion, "5.3.0");
          assert.equal(
            report.isValid,
            true,
            `EPUBCheck reported errors: ${JSON.stringify(report.messages, null, 2)}`,
          );
          assert.equal(
            report.summary.totalErrors,
            0,
            `Expected 0 errors, got ${report.summary.totalErrors}: ${JSON.stringify(report.messages)}`,
          );
          assert.equal(
            report.summary.totalWarnings,
            0,
            `Expected 0 warnings, got ${report.summary.totalWarnings}: ${JSON.stringify(report.messages)}`,
          );
          assert.equal(report.summary.totalFatal, 0);
        } finally {
          await fs.rm(tempDir, { recursive: true, force: true });
        }
      },
    );
  });
});

describe("@openbook/epub: ADR-0038 Slice 4 (EPUB cover)", () => {
  const COVER_PNG = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
  );
  const COVER_JPEG = Buffer.from(
    "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=",
    "base64",
  );
  const KN_ALT = "ಬೆಟ್ಟದ ಮೇಲೆ ಪುಟ್ಟ ಕೃಷ್ಣ";

  const coverAsset = (mediaType: "image/jpeg" | "image/png", altText: string): AssetRef => ({
    id: "asset-cover",
    kind: "image",
    fileName: mediaType === "image/png" ? "cover.png" : "cover.jpg",
    mediaType,
    altText,
    licence: "CC0",
  });

  const resolverFor = (bytes: Uint8Array): AssetResolver => ({
    resolve: async (asset) => {
      if (asset.id !== "asset-cover") throw new Error(`Asset not found: ${asset.id}`);
      return bytes;
    },
  });

  function coverBook(
    options: {
      language?: "en" | "kn";
      mediaType?: "image/jpeg" | "image/png";
      altText?: string;
      showInChapter?: boolean;
    } = {},
  ) {
    const language = options.language ?? "en";
    const book = createBook({
      title: language === "kn" ? "ಪುಟ್ಟ ಕೃಷ್ಣನ ಕಥೆಗಳು" : "Little Krishna Wisdom Stories",
      authors: ["OpenBook Conformance Team"],
      language,
    });
    book.metadata.identifier = `urn:uuid:5f0c1a2e-0038-4004-8000-00000000000${language === "kn" ? 2 : 1}`;
    book.metadata.publishedAt = "2026-01-01T00:00:00Z";
    const altText = options.altText ?? (language === "kn" ? KN_ALT : "A boy on a hill at dawn");
    book.assets = [coverAsset(options.mediaType ?? "image/jpeg", altText)];
    book.publishing.coverAssetId = "asset-cover";
    if (options.showInChapter) {
      book.chapters[0]!.blocks.push({ type: "image", id: "fig-cover", assetId: "asset-cover", caption: [] });
    }
    return book;
  }

  const fileText = (pkg: Awaited<ReturnType<typeof buildEpubPackage>>, filePath: string): string => {
    const file = pkg.files.find((entry) => entry.path === filePath);
    assert.ok(file, `missing ${filePath}`);
    return typeof file.content === "string" ? file.content : new TextDecoder().decode(file.content);
  };

  it("marks the cover image, adds the EPUB 2 meta, and puts the cover page first", async () => {
    const pkg = await buildEpubPackage(coverBook(), { assetResolver: resolverFor(COVER_JPEG) });
    const opf = fileText(pkg, "EPUB/package.opf");

    const coverItems = pkg.manifest.filter((item) => item.properties === "cover-image");
    assert.equal(coverItems.length, 1);
    assert.equal(coverItems[0]!.href, "images/asset-cover.jpg");
    assert.match(opf, new RegExp(`<meta name="cover" content="${coverItems[0]!.id}" />`));
    assert.equal(pkg.metadata.coverImageId, coverItems[0]!.id);
    assert.equal(pkg.spine[0], "cover-page");
    assert.ok(pkg.manifest.some((item) => item.id === "cover-page" && item.href === "text/cover.xhtml"));
    assert.ok(pkg.files.some((file) => file.path === "EPUB/images/asset-cover.jpg"));
  });

  it("generates a cover page with the description as alt text", async () => {
    const pkg = await buildEpubPackage(coverBook({ language: "kn" }), {
      assetResolver: resolverFor(COVER_JPEG),
    });
    const page = fileText(pkg, "EPUB/text/cover.xhtml");
    assert.match(page, /<body class="ob-cover" epub:type="cover">/);
    assert.match(page, /xml:lang="kn" lang="kn"/);
    assert.ok(page.includes(`<img src="../images/asset-cover.jpg" alt="${KN_ALT}" />`));
    assert.equal((page.match(/<img /g) ?? []).length, 1);
  });

  it("lists the cover first in landmarks but not in the table of contents", async () => {
    const pkg = await buildEpubPackage(coverBook(), { assetResolver: resolverFor(COVER_JPEG) });
    const nav = fileText(pkg, "EPUB/nav.xhtml");
    const landmarks = nav.slice(nav.indexOf('epub:type="landmarks"'));
    const toc = nav.slice(nav.indexOf('epub:type="toc"'), nav.indexOf('epub:type="landmarks"'));
    assert.match(landmarks, /<ol>\s*<li><a epub:type="cover" href="text\/cover\.xhtml">Cover<\/a><\/li>/);
    assert.doesNotMatch(toc, /cover\.xhtml/);
  });

  it("packages a picture shown in a chapter and used as the cover only once", async () => {
    const pkg = await buildEpubPackage(coverBook({ showInChapter: true }), {
      assetResolver: resolverFor(COVER_JPEG),
    });
    assert.equal(pkg.files.filter((file) => file.path.startsWith("EPUB/images/")).length, 1);
    assert.equal(pkg.manifest.filter((item) => item.href === "images/asset-cover.jpg").length, 1);
    assert.match(fileText(pkg, "EPUB/text/ch_001.xhtml"), /\.\.\/images\/asset-cover\.jpg/);
  });

  it("emits no cover parts when the Book has no cover", async () => {
    const book = coverBook();
    delete book.publishing.coverAssetId;
    book.assets = [];
    const pkg = await buildEpubPackage(book);
    const all = pkg.files
      .map((file) => (typeof file.content === "string" ? file.content : ""))
      .join("\n");
    assert.doesNotMatch(all, /cover-image|name="cover"|cover\.xhtml|epub:type="cover"/);
    assert.equal(pkg.metadata.coverImageId, undefined);
    assert.ok(!pkg.spine.includes("cover-page"));
  });

  it("fails closed when the cover names a missing asset or has no resolver", async () => {
    const missing = coverBook();
    missing.assets = [];
    await assert.rejects(
      buildEpubPackage(missing, { assetResolver: resolverFor(COVER_JPEG) }),
      (err: unknown) =>
        err instanceof AssetValidationError &&
        err.code === "MISSING_ASSET_REFERENCE" &&
        /Cover references asset/.test(err.message),
    );
    await assert.rejects(
      buildEpubPackage(coverBook()),
      (err: unknown) => err instanceof AssetResolutionError && err.code === "MISSING_RESOLVER",
    );
  });

  it("builds identical bytes for the same Book and cover", async () => {
    const options = { assetResolver: resolverFor(COVER_PNG), modifiedDate: "2026-01-01T00:00:00Z" };
    // createBook assigns random section ids, so build the same Book twice.
    const book = coverBook({ mediaType: "image/png" });
    const first = await buildEpub(book, options);
    const second = await buildEpub(structuredClone(book), options);
    assert.deepEqual(first, second);
    const entries = Object.keys(unzipSync(first));
    assert.ok(entries.includes("EPUB/text/cover.xhtml"));
    assert.ok(entries.includes("EPUB/images/asset-cover.png"));
  });

  const conformanceCases = [
    { label: "an English book with a JPEG cover", language: "en", mediaType: "image/jpeg", bytes: COVER_JPEG },
    { label: "a Kannada book with a JPEG cover", language: "kn", mediaType: "image/jpeg", bytes: COVER_JPEG },
    { label: "an English book with a PNG cover", language: "en", mediaType: "image/png", bytes: COVER_PNG },
  ] as const;

  for (const { label, language, mediaType, bytes } of conformanceCases) {
    it(
      `validates ${label} with official EPUBCheck 5.3.0: zero errors and zero warnings`,
      { skip: !hasSpikeRuntime },
      async () => {
        const epubBytes = await buildEpub(coverBook({ language, mediaType }), {
          assetResolver: resolverFor(bytes),
          modifiedDate: "2026-01-01T00:00:00Z",
        });
        const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "openbook-cover-epub-"));
        const tempEpubPath = path.join(tempDir, "cover.epub");
        try {
          await fs.writeFile(tempEpubPath, epubBytes);
          const adapter = new EpubCheckSubprocessAdapter({
            javaExecutablePath: javaExe,
            epubcheckJarPath: epubcheckJar,
          });
          const report = await adapter.validateEpub(tempEpubPath);
          assert.equal(report.validatorVersion, "5.3.0");
          assert.equal(report.isValid, true, JSON.stringify(report.messages, null, 2));
          assert.equal(report.summary.totalErrors, 0, JSON.stringify(report.messages));
          assert.equal(report.summary.totalWarnings, 0, JSON.stringify(report.messages));
          assert.equal(report.summary.totalFatal, 0);
        } finally {
          await fs.rm(tempDir, { recursive: true, force: true });
        }
      },
    );
  }
});

describe("@openbook/epub: ADR-0041 Slice 2 (lesson boxes)", () => {
  const lessonBook = (language: "en" | "kn") => {
    const book = createBook({ title: language === "kn" ? "ಪಾಠಗಳು" : "Lessons", language, authors: ["A"] });
    book.metadata.identifier = `urn:uuid:5f0c1a2e-0041-4002-8000-00000000001${language === "kn" ? 2 : 1}`;
    book.chapters[0]!.blocks = [
      { type: "paragraph", id: "p1", inlines: [{ type: "text", text: "Once upon a time." }] },
      {
        type: "callout",
        id: "c1",
        title: language === "kn" ? "ನಾವು ಕಲಿತದ್ದು" : "What We Learned",
        inlines: [{ type: "text", text: language === "kn" ? "ಸತ್ಯವೇ ಬೆಳಕು." : 'Be honest & kind, even when "no one" <watches>.' }],
      },
      { type: "callout", id: "c2", title: "", inlines: [{ type: "text", text: "No title here." }] },
    ];
    return book;
  };

  const text = (pkg: Awaited<ReturnType<typeof buildEpubPackage>>, filePath: string) => {
    const file = pkg.files.find((f) => f.path === filePath)!;
    return typeof file.content === "string" ? file.content : new TextDecoder().decode(file.content);
  };

  it("renders a lesson box with its title on its own line, escaped", async () => {
    const pkg = await buildEpubPackage(lessonBook("en"));
    const chapter = text(pkg, "EPUB/text/ch_001.xhtml");
    assert.ok(
      chapter.includes(
        '      <div class="ob-callout" role="note" id="c1">\n        <p class="ob-callout-title">What We Learned</p>\n        <p>Be honest &amp; kind, even when &quot;no one&quot; &lt;watches&gt;.</p>\n      </div>',
      ),
      chapter,
    );
    assert.ok(chapter.includes('<div class="ob-callout" role="note" id="c2">\n        <p>No title here.</p>'));
    assert.doesNotMatch(chapter, /<aside/);
    assert.doesNotMatch(text(pkg, "EPUB/nav.xhtml"), /What We Learned/);
  });

  it("adds the lesson-box styles only when a book has a lesson box", async () => {
    const withBoxes = text(await buildEpubPackage(lessonBook("en")), "EPUB/styles/openbook.css");
    assert.match(withBoxes, /\.ob-callout \{/);
    assert.match(withBoxes, /border: 1\.5px solid currentColor;/);
    assert.doesNotMatch(withBoxes, /\.ob-callout[^}]*background/);
    const plain = createBook({ title: "Plain", language: "en" });
    assert.doesNotMatch(text(await buildEpubPackage(plain), "EPUB/styles/openbook.css"), /ob-callout/);
  });

  it("builds identical bytes for the same book with lesson boxes", async () => {
    const book = lessonBook("kn");
    const options = { modifiedDate: "2026-01-01T00:00:00Z" };
    assert.deepEqual(await buildEpub(book, options), await buildEpub(structuredClone(book), options));
  });

  for (const language of ["en", "kn"] as const) {
    it(
      `validates ${language === "en" ? "an English" : "a Kannada"} book with lesson boxes with official EPUBCheck 5.3.0: zero errors and zero warnings`,
      { skip: !hasSpikeRuntime },
      async () => {
        const bytes = await buildEpub(lessonBook(language), { modifiedDate: "2026-01-01T00:00:00Z" });
        const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "openbook-callout-epub-"));
        const epubPath = path.join(tempDir, "lessons.epub");
        try {
          await fs.writeFile(epubPath, bytes);
          const report = await new EpubCheckSubprocessAdapter({
            javaExecutablePath: javaExe,
            epubcheckJarPath: epubcheckJar,
          }).validateEpub(epubPath);
          assert.equal(report.validatorVersion, "5.3.0");
          assert.equal(report.isValid, true, JSON.stringify(report.messages, null, 2));
          assert.equal(report.summary.totalErrors, 0, JSON.stringify(report.messages));
          assert.equal(report.summary.totalWarnings, 0, JSON.stringify(report.messages));
        } finally {
          await fs.rm(tempDir, { recursive: true, force: true });
        }
      },
    );
  }
});

describe("@openbook/epub: MVP gap G2 (accessibility metadata)", () => {
  const PNG = Uint8Array.from(
    Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64",
    ),
  );
  const pictureBook = (language: "en" | "kn", alts: string[]) => {
    const book = createBook({ title: language === "kn" ? "ಚಿತ್ರಗಳು" : "Pictures", language, authors: ["A"] });
    book.metadata.identifier = `urn:uuid:5f0c1a2e-a110-4002-8000-00000000000${language === "kn" ? 2 : 1}`;
    book.assets = alts.map((altText, i) => ({ id: `pic${i}`, kind: "image", fileName: `pic${i}.png`, mediaType: "image/png", altText, licence: "test" }));
    book.chapters[0]!.blocks = [
      { type: "paragraph", id: "p1", inlines: [{ type: "text", text: "Once upon a time." }] },
      ...alts.map((_, i) => ({ type: "image" as const, id: `img${i}`, assetId: `pic${i}`, caption: [] })),
    ];
    return book;
  };
  const resolver: AssetResolver = { resolve: async () => PNG };
  const opfOf = async (book: ReturnType<typeof createBook>) => {
    const pkg = await buildEpubPackage(book, { assetResolver: resolver, modifiedDate: "2026-01-01T00:00:00Z" });
    const opf = pkg.files.find((f) => f.path.endsWith(".opf"))!;
    return typeof opf.content === "string" ? opf.content : new TextDecoder().decode(opf.content);
  };
  const metas = (opf: string, property: string) =>
    [...opf.matchAll(new RegExp(`<meta property="${property}">([^<]*)</meta>`, "g"))].map((m) => m[1]);

  it("a book without pictures is textual, with navigation features and no hazards", async () => {
    const opf = await opfOf(createBook({ title: "Plain", language: "en", authors: ["A"] }));
    assert.deepEqual(metas(opf, "schema:accessMode"), ["textual"]);
    assert.deepEqual(metas(opf, "schema:accessModeSufficient"), ["textual"]);
    assert.deepEqual(metas(opf, "schema:accessibilityFeature"), ["structuralNavigation", "tableOfContents", "readingOrder"]);
    assert.deepEqual(metas(opf, "schema:accessibilityHazard"), ["none"]);
    assert.match(metas(opf, "schema:accessibilitySummary")[0]!, /It has no pictures\.$/);
    assert.doesNotMatch(opf, /conformsTo/, "features only, no conformance claim");
  });

  it("all pictures described adds alternativeText; some undescribed says so plainly", async () => {
    const all = await opfOf(pictureBook("en", ["A river", "A tree"]));
    assert.deepEqual(metas(all, "schema:accessMode"), ["textual", "visual"]);
    assert.deepEqual(metas(all, "schema:accessModeSufficient"), ["textual", "textual,visual"]);
    assert.ok(metas(all, "schema:accessibilityFeature").includes("alternativeText"));
    assert.match(metas(all, "schema:accessibilitySummary")[0]!, /All 2 pictures have text descriptions\.$/);

    const some = await opfOf(pictureBook("en", ["A river", " "]));
    assert.deepEqual(metas(some, "schema:accessModeSufficient"), ["textual,visual"]);
    assert.ok(!metas(some, "schema:accessibilityFeature").includes("alternativeText"));
    assert.match(metas(some, "schema:accessibilitySummary")[0]!, /1 of 2 pictures have no text description\.$/);
  });

  for (const language of ["en", "kn"] as const) {
    it(
      `a ${language} book with accessibility metadata passes EPUBCheck 5.3.0 with no messages`,
      { skip: !hasSpikeRuntime },
      async () => {
        const epubBytes = await buildEpub(pictureBook(language, ["A river", "A tree"]), {
          assetResolver: resolver,
          modifiedDate: "2026-01-01T00:00:00Z",
        });
        const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "openbook-a11y-epub-"));
        const tempEpubPath = path.join(tempDir, "a11y.epub");
        try {
          await fs.writeFile(tempEpubPath, epubBytes);
          const adapter = new EpubCheckSubprocessAdapter({ javaExecutablePath: javaExe, epubcheckJarPath: epubcheckJar });
          const report = await adapter.validateEpub(tempEpubPath);
          assert.equal(report.isValid, true, JSON.stringify(report.messages, null, 2));
          assert.equal(report.summary.totalErrors, 0, JSON.stringify(report.messages));
          assert.equal(report.summary.totalWarnings, 0, JSON.stringify(report.messages));
          assert.equal(report.summary.totalFatal, 0);
        } finally {
          await fs.rm(tempDir, { recursive: true, force: true });
        }
      },
    );
  }
});
