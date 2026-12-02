import { describe, expect, it } from 'vitest';
import {
  buildCsvFromPages,
  buildWordCompatibleDoc,
  solveTargetQualityPreset,
} from '../utils/convertHelpers';
import { ScannedPage } from '../types/scanner';

const SAMPLE_PAGES: ScannedPage[] = [
  {
    id: 'p1',
    documentId: 'd1',
    pageIndex: 0,
    originalUri: 'a.jpg',
    processedUri: 'a.jpg',
    rotation: 0,
    filter: 'magic_color',
    adjustments: { brightness: 0, contrast: 0, sharpness: 20 },
    ocrText: 'Coffee  2  $8.50\nNotebook  1  $4.00',
    createdAt: 1,
  },
];

describe('offline convert helpers & target-MB compression solver', () => {
  it('builds a Word-compatible HTML document with escaped title and paragraphs', () => {
    const doc = buildWordCompatibleDoc('Q4 <Receipts>', SAMPLE_PAGES);
    expect(doc).toContain('Q4 &lt;Receipts&gt;');
    expect(doc).toContain('Coffee  2  $8.50');
    expect(doc).toContain('Page 1');
  });

  it('splits multi-space receipt columns into RFC-4180 CSV rows', () => {
    const csv = buildCsvFromPages(SAMPLE_PAGES);
    const lines = csv.split('\r\n');
    expect(lines[0]).toBe('Page,Line,Column 1,Column 2,Column 3');
    expect(lines[1]).toBe('1,1,Coffee,2,$8.50');
    expect(lines[2]).toBe('1,2,Notebook,1,$4.00');
  });

  it('selects optimal quality preset for target size limits', () => {
    expect(solveTargetQualityPreset(1, 500)).toBe('high');
    expect(solveTargetQualityPreset(2, 500)).toBe('balanced');
    expect(solveTargetQualityPreset(8, 1024)).toBe('small');
  });
});
