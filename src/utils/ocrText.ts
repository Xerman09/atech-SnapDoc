import { z } from 'zod';
import { ScannedPage } from '../types/scanner';

const OcrTextSchema = z.string().max(20000);

/**
 * Cleans and normalizes extracted or typed page text for offline indexing and Searchable PDFs.
 */
export function normalizeExtractedText(raw: string): string {
  const cleaned = raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  const parsed = OcrTextSchema.safeParse(cleaned);
  return parsed.success ? parsed.data : cleaned.slice(0, 20000);
}

/**
 * Strips non-WinAnsi characters so pdf-lib's StandardFonts.Helvetica can safely
 * embed an invisible searchable text layer without throwing encoding errors.
 */
export function sanitizeForPdfStandardFont(text: string): string {
  return text.replace(/[^\x20-\x7E\n]/g, ' ');
}

/**
 * Wraps normalized text into fixed-width lines for invisible PDF text-layer embedding.
 */
export function buildSearchablePdfLines(
  text: string,
  maxCharsPerLine = 84,
  maxLines = 60
): string[] {
  const safe = sanitizeForPdfStandardFont(normalizeExtractedText(text));
  if (!safe) return [];
  const rawLines = safe.split('\n');
  const wrapped: string[] = [];

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    let remaining = trimmed;
    while (remaining.length > maxCharsPerLine && wrapped.length < maxLines) {
      let splitAt = remaining.lastIndexOf(' ', maxCharsPerLine);
      if (splitAt <= 0) splitAt = maxCharsPerLine;
      wrapped.push(remaining.slice(0, splitAt).trim());
      remaining = remaining.slice(splitAt).trim();
    }
    if (remaining && wrapped.length < maxLines) {
      wrapped.push(remaining);
    }
    if (wrapped.length >= maxLines) break;
  }

  return wrapped;
}

export function estimateDocumentTextStats(pages: ScannedPage[]): {
  indexedPages: number;
  wordCount: number;
  charCount: number;
} {
  let indexedPages = 0;
  let wordCount = 0;
  let charCount = 0;
  for (const p of pages) {
    const t = p.ocrText?.trim() ?? '';
    if (t.length > 0) {
      indexedPages++;
      charCount += t.length;
      wordCount += t.split(/\s+/).filter(Boolean).length;
    }
  }
  return { indexedPages, wordCount, charCount };
}
