/**
 * SPDX-License-Identifier: Apache-2.0
 *
 * Export surface (ADR-0030), presented as export cards in the
 * ADR-0039 Publish step. Delegates generation and filesystem writes to
 * DesktopExportController / ExportSaveHostAdapter. No engine or Tauri
 * details live here.
 */
import { useState } from "react";
import type { ExportFormat } from "../workflow/domain/exportHostAdapter.js";
import { toAuthorMessage } from "../workflow/domain/studioShellErrors.js";
import {
  DesktopExportController,
  type ExportUiStatus,
} from "../host/desktopExportController.js";
import type { PrintTrimId } from "@openbook/pdf/print-profile";
import {
  PRINT_TRIM_SIZES,
  readPaperbackTrim,
  rememberPaperbackTrim,
  type PaperbackTrimStorage,
} from "../workflow/domain/paperbackExport.js";

interface ExportCard {
  readonly format: ExportFormat;
  readonly title: string;
  readonly description: string;
  readonly primary: boolean;
}

const CARDS: readonly ExportCard[] = [
  {
    format: "epub",
    title: "EPUB ebook",
    description: "For Kindle, Apple Books, Kobo, and other ebook stores.",
    primary: true,
  },
  { format: "pdf", title: "PDF for reading", description: "A copy to read on screen or share.", primary: false },
  { format: "html", title: "Web page", description: "HTML you can put on a website.", primary: false },
];

export interface ExportPanelProps {
  readonly controller: DesktopExportController;
  /** True when the book has a clean check for its current state. */
  readonly ready: boolean;
  /** ADR-0042: the book's project id, for remembering its paperback size on this computer. */
  readonly bookKey: string | null;
}

/** Browser storage, or nothing when it is unavailable (private window, blocked site data). */
function localStore(): PaperbackTrimStorage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

export default function ExportPanel({ controller, ready, bookKey }: ExportPanelProps) {
  const [status, setStatus] = useState<ExportUiStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [trim, setTrim] = useState<PrintTrimId>(() => readPaperbackTrim(localStore(), bookKey));
  const [trimFor, setTrimFor] = useState(bookKey);
  if (trimFor !== bookKey) {
    setTrimFor(bookKey);
    setTrim(readPaperbackTrim(localStore(), bookKey));
  }
  const canExport = ready && controller.canExport();

  const runExport = async (format: ExportFormat) => {
    setBusy(true);
    setStatus({ phase: "exporting", format, message: `Exporting ${format.toUpperCase()}…` });
    try {
      setStatus(await controller.exportFormat(format));
    } finally {
      setBusy(false);
    }
  };

  const runPaperbackExport = async () => {
    setBusy(true);
    setStatus({ phase: "exporting", format: "pdf", message: "Making the paperback PDF…" });
    try {
      const result = await controller.exportFormat("pdf", { pdfProfile: { kind: "print", trim } });
      if (result.phase === "succeeded") rememberPaperbackTrim(localStore(), bookKey, trim);
      setStatus(result);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="export-panel" aria-label="Export your book">
      <div className="export-cards">
        {CARDS.map((card) => (
          <section key={card.format} className="export-card" aria-label={card.title}>
            <h3>{card.title}</h3>
            <p>{card.description}</p>
            <button
              type="button"
              className={card.primary ? "studio-btn studio-btn-primary" : "studio-btn"}
              data-testid={`export-${card.format}`}
              disabled={!canExport || busy}
              title={canExport ? `Choose where to save the ${card.title}` : "Check your book first"}
              onClick={() => void runExport(card.format)}
            >
              Export {card.format.toUpperCase()}…
            </button>
          </section>
        ))}
        <section className="export-card" aria-label="PDF for a paperback">
          <h3>PDF for a paperback</h3>
          <p>The inside pages for a printed book (KDP and similar). Upload the cover separately.</p>
          <label className="export-trim">
            Trim size
            <select
              value={trim}
              data-testid="export-paperback-trim"
              disabled={busy}
              onChange={(event) => setTrim(event.target.value as PrintTrimId)}
            >
              {PRINT_TRIM_SIZES.map((size) => (
                <option key={size.id} value={size.id}>
                  {size.label}
                </option>
              ))}
            </select>
          </label>
          <p className="export-hint">Pick a size your print service offers for your ink.</p>
          <button
            type="button"
            className="studio-btn"
            data-testid="export-paperback"
            disabled={!canExport || busy}
            title={canExport ? "Choose where to save the paperback PDF" : "Check your book first"}
            onClick={() => void runPaperbackExport()}
          >
            Export paperback PDF…
          </button>
        </section>
      </div>
      {status ? (
        <p
          className={`export-status export-status-${status.phase}`}
          role="status"
          data-testid="export-status"
        >
          {status.phase === "failed" ? toAuthorMessage(status.message, "export") : status.message}
        </p>
      ) : null}
    </section>
  );
}
