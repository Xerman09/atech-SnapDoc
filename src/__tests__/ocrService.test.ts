import { describe, expect, it } from 'vitest';
import {
  buildSearchablePdfLines,
  estimateDocumentTextStats,
  normalizeExtractedText,
  sanitizeForPdfStandardFont,
} from '../utils/ocrText';

describe('offline OCR & searchable PDF text service', () => {
  it('normalizes whitespace and line endings cleanly', () => {
    expect(normalizeExtractedText('  Hello   \r\n\r\n\r\nWorld  ')).toBe('Hello\n\nWorld');
  });

  it('sanitizes non-ASCII characters for pdf-lib StandardFonts', () => {
    expect(sanitizeForPdfStandardFont('Invoice #42 — Paid ✓')).toBe('Invoice #42   Paid  ');
  });

  it('wraps searchable PDF text lines within character limits', () => {
    const lines = buildSearchablePdfLines(
      'SnapDoc offline searchable PDF layer keeps every word findable across pages.',
      28
    );
    expect(lines.length).toBeGreaterThanOrEqual(3);
    for (const line of lines) {
      expect(line.length).toBeLessThanOrEqual(28);
    }
  });

  it('computes document indexed page and word stats', () => {
    const stats = estimateDocumentTextStats([
      {
        id: 'p1',
        documentId: 'd1',
        pageIndex: 0,
        originalUri: 'a',
        processedUri: 'a',
        rotation: 0,
        filter: 'magic_color',
        adjustments: { brightness: 0, contrast: 0, sharpness: 20 },
        ocrText: 'Receipt Total 42.50',
        createdAt: 1,
      },
      {
        id: 'p2',
        documentId: 'd1',
        pageIndex: 1,
        originalUri: 'b',
        processedUri: 'b',
        rotation: 0,
        filter: 'magic_color',
        adjustments: { brightness: 0, contrast: 0, sharpness: 20 },
        createdAt: 2,
      },
    ]);
    expect(stats.indexedPages).toBe(1);
    expect(stats.wordCount).toBe(3);
  });
});
