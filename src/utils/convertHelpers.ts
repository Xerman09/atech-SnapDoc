import { ExportQualityPreset } from '../services/export/exportService';
import { ScannedPage } from '../types/scanner';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeCsvCell(raw: string): string {
  const cleaned = raw.replace(/\r?\n/g, ' ').trim();
  if (/[",]/.test(cleaned)) {
    return `"${cleaned.replace(/"/g, '""')}"`;
  }
  return cleaned;
}

/**
 * Generates an offline Microsoft Word-compatible (.doc HTML) document
 * from scanned pages and their indexed OCR text.
 */
export function buildWordCompatibleDoc(
  title: string,
  pages: ScannedPage[]
): string {
  const safeTitle = escapeHtml(title || 'ATECH DocScan Document');
  const sections = pages
    .map((p, idx) => {
      const text = p.ocrText?.trim()
        ? p.ocrText
            .trim()
            .split(/\n+/)
            .map((line) => `<p>${escapeHtml(line)}</p>`)
            .join('\n')
        : '<p><em>(Scanned page — add text via Extract Text to include searchable paragraphs.)</em></p>';
      return `<section style="margin-bottom:24px;"><h2>Page ${idx + 1}</h2>${text}</section>`;
    })
    .join('\n<hr />\n');

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head><meta charset="utf-8"><title>${safeTitle}</title></head>
<body style="font-family:Calibri,Arial,sans-serif;line-height:1.5;color:#111;">
<h1>${safeTitle}</h1>
${sections}
</body>
</html>`;
}

/**
 * Converts indexed page text lines into a clean Excel-compatible RFC-4180 CSV spreadsheet.
 * Splits tab or multi-space separated columns automatically (ideal for receipts & tables).
 */
export function buildCsvFromPages(pages: ScannedPage[]): string {
  const rows: string[] = ['Page,Line,Column 1,Column 2,Column 3'];
  pages.forEach((p, pageIdx) => {
    const raw = p.ocrText?.trim() ?? '';
    if (!raw) {
      rows.push(`${pageIdx + 1},1,"(No indexed text)",,`);
      return;
    }
    const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
    lines.forEach((line, lineIdx) => {
      const cols = line
        .trim()
        .split(/\t+|\s{2,}/)
        .slice(0, 3);
      const c1 = escapeCsvCell(cols[0] ?? '');
      const c2 = escapeCsvCell(cols[1] ?? '');
      const c3 = escapeCsvCell(cols[2] ?? '');
      rows.push(`${pageIdx + 1},${lineIdx + 1},${c1},${c2},${c3}`);
    });
  });
  return rows.join('\r\n');
}

/**
 * Picks the highest quality preset whose estimated PDF size stays under `targetMaxKb`.
 */
export function solveTargetQualityPreset(
  pageCount: number,
  targetMaxKb: number
): ExportQualityPreset {
  const safeCount = Math.max(1, pageCount);
  if (safeCount * 380 <= targetMaxKb) return 'high';
  if (safeCount * 185 <= targetMaxKb) return 'balanced';
  return 'small';
}
