import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';
import { z } from 'zod';
import {
  AdjustmentSettings,
  BarcodeHistoryItem,
  CropQuad,
  DocumentFolder,
  FilterPreset,
  ScanDocument,
  ScannedPage,
} from '../../types/scanner';
import { deleteLocalScanFile } from './localFiles';
import {
  webAddBarcodeHistory,
  webAddPage,
  webClearBarcodeHistory,
  webCreateDocument,
  webDeleteBarcodeHistory,
  webDeleteDocument,
  webDeletePage,
  webEmptyTrash,
  webListBarcodeHistory,
  webListDocuments,
  webListPages,
  webListTrashDocuments,
  webMovePage,
  webRenameDocument,
  webRestoreDocument,
  webSearchDocumentIdsByOcrText,
  webSoftDeleteDocument,
  webTogglePinDocument,
  webUpdateDocumentFolder,
  webUpdatePage,
  webWipeAll,
} from './webDbFallback';

const DB_NAME = 'snapdoc.db';

const TitleSchema = z
  .string()
  .trim()
  .min(1, 'Document title cannot be empty')
  .max(80, 'Document title must be 80 characters or fewer');

const FilterSchema = z.enum([
  'original',
  'magic_color',
  'notebook_clean',
  'erase_handwriting',
  'grayscale',
  'bw_scan',
  'receipt',
  'whiteboard',
  'eco_print',
]);

const FolderSchema = z.enum(['General', 'Receipts', 'IDs', 'Work', 'School']);

const StrokeSchema = z.array(
  z.object({
    x: z.number().min(0).max(1),
    y: z.number().min(0).max(1),
  })
);

const AdjustmentsSchema = z.object({
  brightness: z.number().min(-100).max(100),
  contrast: z.number().min(-100).max(100),
  sharpness: z.number().min(0).max(100),
  whitening: z.number().min(0).max(100).optional(),
  despeckle: z.boolean().optional(),
  cleanMargins: z.boolean().optional(),
  decurl: z.boolean().optional(),
  stamp: z.enum(['none', 'PAID', 'APPROVED', 'CONFIDENTIAL']).optional(),
  signatureStrokes: z.array(StrokeSchema).optional(),
  eraserStrokes: z.array(StrokeSchema).optional(),
  highlightStrokes: z.array(StrokeSchema).optional(),
  redactionStrokes: z.array(StrokeSchema).optional(),
});

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync(DB_NAME);
      await db.execAsync(`
        PRAGMA journal_mode = WAL;
        PRAGMA foreign_keys = ON;
        CREATE TABLE IF NOT EXISTS documents (
          id TEXT PRIMARY KEY NOT NULL,
          title TEXT NOT NULL,
          folder TEXT NOT NULL DEFAULT 'General',
          page_count INTEGER NOT NULL DEFAULT 0,
          cover_uri TEXT,
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS pages (
          id TEXT PRIMARY KEY NOT NULL,
          document_id TEXT NOT NULL,
          page_index INTEGER NOT NULL,
          original_uri TEXT NOT NULL,
          processed_uri TEXT NOT NULL,
          crop_quad_json TEXT,
          rotation INTEGER NOT NULL DEFAULT 0,
          filter TEXT NOT NULL DEFAULT 'original',
          adjustments_json TEXT NOT NULL,
          created_at INTEGER NOT NULL,
          FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
        );
        CREATE TABLE IF NOT EXISTS barcode_history (
          id TEXT PRIMARY KEY NOT NULL,
          format TEXT NOT NULL,
          raw_value TEXT NOT NULL,
          payload_type TEXT NOT NULL,
          scanned_at INTEGER NOT NULL
        );
      `);
      try {
        await db.execAsync(
          "ALTER TABLE documents ADD COLUMN folder TEXT NOT NULL DEFAULT 'General';"
        );
      } catch {
        // Column already exists on upgraded databases
      }
      try {
        await db.execAsync('ALTER TABLE pages ADD COLUMN ocr_text TEXT;');
      } catch {
        // Column already exists on upgraded databases
      }
      try {
        await db.execAsync(
          'ALTER TABLE documents ADD COLUMN is_pinned INTEGER NOT NULL DEFAULT 0;'
        );
      } catch {
        // Column already exists
      }
      try {
        await db.execAsync('ALTER TABLE documents ADD COLUMN deleted_at INTEGER;');
      } catch {
        // Column already exists
      }
      return db;
    })();
  }
  return dbPromise;
}

export function sanitizeDocumentTitle(rawTitle: string): string {
  const cleaned = rawTitle.replace(/[\r\n\t<>]/g, ' ').trim();
  const parsed = TitleSchema.safeParse(cleaned || 'Scanned Document');
  return parsed.success ? parsed.data : 'Scanned Document';
}

interface DocumentRow {
  id: string;
  title: string;
  folder?: string;
  is_pinned?: number;
  deleted_at?: number | null;
  page_count: number;
  cover_uri: string | null;
  created_at: number;
  updated_at: number;
}

interface PageRow {
  id: string;
  document_id: string;
  page_index: number;
  original_uri: string;
  processed_uri: string;
  crop_quad_json: string | null;
  rotation: number;
  filter: string;
  adjustments_json: string;
  ocr_text?: string | null;
  created_at: number;
}

function mapDocumentRow(row: DocumentRow): ScanDocument {
  const parsedFolder = FolderSchema.safeParse(row.folder);
  return {
    id: row.id,
    title: row.title,
    folder: parsedFolder.success ? parsedFolder.data : 'General',
    isPinned: Boolean(row.is_pinned),
    deletedAt: row.deleted_at ?? null,
    pageCount: row.page_count,
    coverUri: row.cover_uri ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapPageRow(row: PageRow): ScannedPage {
  let cropQuad: CropQuad | undefined;
  if (row.crop_quad_json) {
    try {
      cropQuad = JSON.parse(row.crop_quad_json) as CropQuad;
    } catch {
      cropQuad = undefined;
    }
  }

  let adjustments: AdjustmentSettings = { brightness: 0, contrast: 0, sharpness: 15 };
  try {
    const parsed = AdjustmentsSchema.safeParse(JSON.parse(row.adjustments_json));
    if (parsed.success) adjustments = parsed.data;
  } catch {
    // Keep default adjustments
  }

  const parsedFilter = FilterSchema.safeParse(row.filter);
  const filter: FilterPreset = parsedFilter.success ? parsedFilter.data : 'original';

  const rot = row.rotation === 90 || row.rotation === 180 || row.rotation === 270 ? row.rotation : 0;

  return {
    id: row.id,
    documentId: row.document_id,
    pageIndex: row.page_index,
    originalUri: row.original_uri,
    processedUri: row.processed_uri,
    cropQuad,
    rotation: rot,
    filter,
    adjustments,
    ocrText: row.ocr_text ?? undefined,
    createdAt: row.created_at,
  };
}

export async function listDocuments(): Promise<ScanDocument[]> {
  if (Platform.OS === 'web') return webListDocuments();
  const db = await getDb();
  const rows = await db.getAllAsync<DocumentRow>(
    'SELECT id, title, folder, is_pinned, deleted_at, page_count, cover_uri, created_at, updated_at FROM documents WHERE deleted_at IS NULL ORDER BY is_pinned DESC, updated_at DESC'
  );
  return rows.map(mapDocumentRow);
}

export async function listTrashDocuments(): Promise<ScanDocument[]> {
  if (Platform.OS === 'web') return webListTrashDocuments();
  const db = await getDb();
  const rows = await db.getAllAsync<DocumentRow>(
    'SELECT id, title, folder, is_pinned, deleted_at, page_count, cover_uri, created_at, updated_at FROM documents WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC'
  );
  return rows.map(mapDocumentRow);
}

export async function togglePinDocument(
  documentId: string,
  isPinned: boolean
): Promise<void> {
  if (Platform.OS === 'web') {
    webTogglePinDocument(documentId, isPinned);
    return;
  }
  const db = await getDb();
  await db.runAsync(
    'UPDATE documents SET is_pinned = ?, updated_at = ? WHERE id = ?',
    [isPinned ? 1 : 0, Date.now(), documentId]
  );
}

export async function softDeleteDocument(documentId: string): Promise<void> {
  if (Platform.OS === 'web') {
    webSoftDeleteDocument(documentId);
    return;
  }
  const db = await getDb();
  await db.runAsync(
    'UPDATE documents SET deleted_at = ?, is_pinned = 0 WHERE id = ?',
    [Date.now(), documentId]
  );
}

export async function restoreDocument(documentId: string): Promise<void> {
  if (Platform.OS === 'web') {
    webRestoreDocument(documentId);
    return;
  }
  const db = await getDb();
  await db.runAsync(
    'UPDATE documents SET deleted_at = NULL, updated_at = ? WHERE id = ?',
    [Date.now(), documentId]
  );
}

export async function emptyTrash(): Promise<void> {
  if (Platform.OS === 'web') {
    webEmptyTrash();
    return;
  }
  const trashed = await listTrashDocuments();
  for (const doc of trashed) {
    await deleteDocument(doc.id);
  }
}

export async function createDocument(
  title: string,
  folder: DocumentFolder = 'General'
): Promise<ScanDocument> {
  const safeTitle = sanitizeDocumentTitle(title);
  const parsedFolder = FolderSchema.safeParse(folder);
  const safeFolder: DocumentFolder = parsedFolder.success ? parsedFolder.data : 'General';
  const now = Date.now();
  const id = `doc_${now}_${Math.random().toString(36).slice(2, 7)}`;

  if (Platform.OS === 'web') {
    return webCreateDocument({
      id,
      title: safeTitle,
      folder: safeFolder,
      pageCount: 0,
      createdAt: now,
      updatedAt: now,
    });
  }

  const db = await getDb();
  await db.runAsync(
    'INSERT INTO documents (id, title, folder, page_count, cover_uri, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [id, safeTitle, safeFolder, 0, null, now, now]
  );

  return {
    id,
    title: safeTitle,
    folder: safeFolder,
    pageCount: 0,
    createdAt: now,
    updatedAt: now,
  };
}

export async function renameDocument(documentId: string, newTitle: string): Promise<string> {
  const safeTitle = sanitizeDocumentTitle(newTitle);
  if (Platform.OS === 'web') return webRenameDocument(documentId, safeTitle);
  const db = await getDb();
  const now = Date.now();
  await db.runAsync(
    'UPDATE documents SET title = ?, updated_at = ? WHERE id = ?',
    [safeTitle, now, documentId]
  );
  return safeTitle;
}

export async function updateDocumentFolder(
  documentId: string,
  folder: DocumentFolder
): Promise<DocumentFolder> {
  const parsed = FolderSchema.safeParse(folder);
  const safeFolder: DocumentFolder = parsed.success ? parsed.data : 'General';
  if (Platform.OS === 'web') return webUpdateDocumentFolder(documentId, safeFolder);
  const db = await getDb();
  const now = Date.now();
  await db.runAsync(
    'UPDATE documents SET folder = ?, updated_at = ? WHERE id = ?',
    [safeFolder, now, documentId]
  );
  return safeFolder;
}

/**
 * Combines pages from multiple documents into a new merged document (preserving order).
 */
export async function mergeDocuments(
  documentIds: string[],
  mergedTitle: string
): Promise<ScanDocument> {
  if (documentIds.length < 2) {
    throw new Error('Select at least 2 documents to merge.');
  }
  const merged = await createDocument(mergedTitle, 'General');
  for (const docId of documentIds) {
    const pages = await listPagesByDocument(docId);
    for (const p of pages) {
      await addPageToDocument({
        documentId: merged.id,
        originalUri: p.originalUri,
        processedUri: p.processedUri,
        cropQuad: p.cropQuad,
        filter: p.filter,
        adjustments: p.adjustments,
      });
    }
  }
  const allDocs = await listDocuments();
  return allDocs.find((d) => d.id === merged.id) ?? merged;
}

/**
 * Duplicates a scanned page within the same document so edits can be tried non-destructively.
 */
export async function duplicatePage(
  documentId: string,
  page: ScannedPage
): Promise<ScannedPage> {
  return addPageToDocument({
    documentId,
    originalUri: page.originalUri,
    processedUri: page.processedUri,
    cropQuad: page.cropQuad,
    filter: page.filter,
    adjustments: page.adjustments,
  });
}

/**
 * Reverses the page order of a document (1..N -> N..1).
 */
export async function reversePageOrder(documentId: string): Promise<void> {
  const pages = await listPagesByDocument(documentId);
  if (pages.length < 2) return;
  const reversed = [...pages].reverse();
  if (Platform.OS === 'web') {
    for (let i = 0; i < pages.length - 1; i++) {
      for (let j = 0; j < pages.length - 1 - i; j++) {
        await webMovePage(documentId, reversed[pages.length - 1 - i].id, 'up');
      }
    }
    return;
  }
  const db = await getDb();
  const now = Date.now();
  for (let i = 0; i < reversed.length; i++) {
    await db.runAsync('UPDATE pages SET page_index = ? WHERE id = ?', [
      i,
      reversed[i].id,
    ]);
  }
  await db.runAsync(
    'UPDATE documents SET cover_uri = ?, updated_at = ? WHERE id = ?',
    [reversed[0].processedUri, now, documentId]
  );
}

export async function listPagesByDocument(documentId: string): Promise<ScannedPage[]> {
  if (Platform.OS === 'web') return webListPages(documentId);
  const db = await getDb();
  const rows = await db.getAllAsync<PageRow>(
    'SELECT * FROM pages WHERE document_id = ? ORDER BY page_index ASC',
    [documentId]
  );
  return rows.map(mapPageRow);
}

async function syncDocumentSummary(db: SQLite.SQLiteDatabase, documentId: string): Promise<void> {
  const pages = await db.getAllAsync<{ processed_uri: string }>(
    'SELECT processed_uri FROM pages WHERE document_id = ? ORDER BY page_index ASC',
    [documentId]
  );
  const coverUri = pages[0]?.processed_uri ?? null;
  await db.runAsync(
    'UPDATE documents SET page_count = ?, cover_uri = ?, updated_at = ? WHERE id = ?',
    [pages.length, coverUri, Date.now(), documentId]
  );
}

export async function addPageToDocument(params: {
  documentId: string;
  originalUri: string;
  processedUri: string;
  cropQuad?: CropQuad;
  filter: FilterPreset;
  adjustments: AdjustmentSettings;
}): Promise<ScannedPage> {
  const validFilter = FilterSchema.parse(params.filter);
  const validAdjustments = AdjustmentsSchema.parse(params.adjustments);
  const now = Date.now();
  const id = `page_${now}_${Math.random().toString(36).slice(2, 7)}`;

  if (Platform.OS === 'web') {
    const existing = webListPages(params.documentId);
    return webAddPage({
      id,
      documentId: params.documentId,
      pageIndex: existing.length,
      originalUri: params.originalUri,
      processedUri: params.processedUri,
      cropQuad: params.cropQuad,
      rotation: 0,
      filter: validFilter,
      adjustments: validAdjustments,
      createdAt: now,
    });
  }

  const db = await getDb();
  const countRow = await db.getFirstAsync<{ max_idx: number | null }>(
    'SELECT MAX(page_index) as max_idx FROM pages WHERE document_id = ?',
    [params.documentId]
  );
  const nextIndex = (countRow?.max_idx ?? -1) + 1;

  await db.runAsync(
    `INSERT INTO pages (
      id, document_id, page_index, original_uri, processed_uri,
      crop_quad_json, rotation, filter, adjustments_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      params.documentId,
      nextIndex,
      params.originalUri,
      params.processedUri,
      params.cropQuad ? JSON.stringify(params.cropQuad) : null,
      0,
      validFilter,
      JSON.stringify(validAdjustments),
      now,
    ]
  );

  await syncDocumentSummary(db, params.documentId);

  return {
    id,
    documentId: params.documentId,
    pageIndex: nextIndex,
    originalUri: params.originalUri,
    processedUri: params.processedUri,
    cropQuad: params.cropQuad,
    rotation: 0,
    filter: validFilter,
    adjustments: validAdjustments,
    createdAt: now,
  };
}

export async function updatePage(params: {
  pageId: string;
  documentId: string;
  originalUri: string;
  processedUri: string;
  cropQuad?: CropQuad;
  filter: FilterPreset;
  adjustments: AdjustmentSettings;
}): Promise<void> {
  const validFilter = FilterSchema.parse(params.filter);
  const validAdjustments = AdjustmentsSchema.parse(params.adjustments);

  if (Platform.OS === 'web') {
    webUpdatePage(params.pageId, params.documentId, {
      originalUri: params.originalUri,
      processedUri: params.processedUri,
      cropQuad: params.cropQuad,
      filter: validFilter,
      adjustments: validAdjustments,
    });
    return;
  }

  const db = await getDb();

  await db.runAsync(
    `UPDATE pages
     SET original_uri = ?, processed_uri = ?, crop_quad_json = ?, filter = ?, adjustments_json = ?
     WHERE id = ? AND document_id = ?`,
    [
      params.originalUri,
      params.processedUri,
      params.cropQuad ? JSON.stringify(params.cropQuad) : null,
      validFilter,
      JSON.stringify(validAdjustments),
      params.pageId,
      params.documentId,
    ]
  );

  await syncDocumentSummary(db, params.documentId);
}

export async function movePageOrder(
  documentId: string,
  pageId: string,
  direction: 'up' | 'down'
): Promise<void> {
  if (Platform.OS === 'web') {
    webMovePage(documentId, pageId, direction);
    return;
  }
  const db = await getDb();
  const pages = await listPagesByDocument(documentId);
  const idx = pages.findIndex((p) => p.id === pageId);
  if (idx === -1) return;

  const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= pages.length) return;

  const reordered = [...pages];
  [reordered[idx], reordered[swapIdx]] = [reordered[swapIdx], reordered[idx]];

  await db.withTransactionAsync(async () => {
    for (let i = 0; i < reordered.length; i++) {
      await db.runAsync(
        'UPDATE pages SET page_index = ? WHERE id = ? AND document_id = ?',
        [i, reordered[i].id, documentId]
      );
    }
    await syncDocumentSummary(db, documentId);
  });
}

export async function deletePage(documentId: string, pageId: string): Promise<void> {
  if (Platform.OS === 'web') {
    webDeletePage(documentId, pageId);
    return;
  }
  const db = await getDb();
  const target = await db.getFirstAsync<{ original_uri: string; processed_uri: string }>(
    'SELECT original_uri, processed_uri FROM pages WHERE id = ? AND document_id = ?',
    [pageId, documentId]
  );

  await db.runAsync('DELETE FROM pages WHERE id = ? AND document_id = ?', [pageId, documentId]);

  if (target) {
    deleteLocalScanFile(target.original_uri);
    if (target.processed_uri !== target.original_uri) {
      deleteLocalScanFile(target.processed_uri);
    }
  }

  const remaining = await listPagesByDocument(documentId);
  await db.withTransactionAsync(async () => {
    for (let i = 0; i < remaining.length; i++) {
      await db.runAsync('UPDATE pages SET page_index = ? WHERE id = ?', [i, remaining[i].id]);
    }
    await syncDocumentSummary(db, documentId);
  });
}

export async function deleteDocument(documentId: string): Promise<void> {
  if (Platform.OS === 'web') {
    webDeleteDocument(documentId);
    return;
  }
  const db = await getDb();
  const pages = await listPagesByDocument(documentId);
  await db.runAsync('DELETE FROM documents WHERE id = ?', [documentId]);

  for (const p of pages) {
    deleteLocalScanFile(p.originalUri);
    if (p.processedUri !== p.originalUri) {
      deleteLocalScanFile(p.processedUri);
    }
  }
}

export async function updatePageOcrText(
  pageId: string,
  documentId: string,
  rawText: string
): Promise<string> {
  const safeText = rawText.trim().slice(0, 20000);
  if (Platform.OS === 'web') {
    webUpdatePage(pageId, documentId, { ocrText: safeText });
    return safeText;
  }
  const db = await getDb();
  await db.runAsync(
    'UPDATE pages SET ocr_text = ? WHERE id = ? AND document_id = ?',
    [safeText, pageId, documentId]
  );
  await db.runAsync('UPDATE documents SET updated_at = ? WHERE id = ?', [
    Date.now(),
    documentId,
  ]);
  return safeText;
}

export async function searchDocumentIdsByOcrText(query: string): Promise<string[]> {
  const cleaned = query.trim();
  if (!cleaned) return [];
  if (Platform.OS === 'web') {
    return webSearchDocumentIdsByOcrText(cleaned);
  }
  const db = await getDb();
  const pattern = `%${cleaned}%`;
  const rows = await db.getAllAsync<{ document_id: string }>(
    'SELECT DISTINCT document_id FROM pages WHERE ocr_text LIKE ? COLLATE NOCASE',
    [pattern]
  );
  return rows.map((r) => r.document_id);
}

export async function listBarcodeHistory(): Promise<BarcodeHistoryItem[]> {
  if (Platform.OS === 'web') {
    return webListBarcodeHistory();
  }
  const db = await getDb();
  const rows = await db.getAllAsync<{
    id: string;
    format: string;
    raw_value: string;
    payload_type: BarcodeHistoryItem['payloadType'];
    scanned_at: number;
  }>('SELECT * FROM barcode_history ORDER BY scanned_at DESC LIMIT 100');

  return rows.map((row) => ({
    id: row.id,
    format: row.format,
    rawValue: row.raw_value,
    payloadType: row.payload_type,
    scannedAt: row.scanned_at,
  }));
}

export async function addBarcodeHistoryItem(params: {
  format: string;
  rawValue: string;
  payloadType: BarcodeHistoryItem['payloadType'];
}): Promise<BarcodeHistoryItem> {
  const safeFormat = params.format.trim().slice(0, 32) || 'qr';
  const safeRaw = params.rawValue.trim().slice(0, 4096);
  const item: BarcodeHistoryItem = {
    id: `bc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    format: safeFormat,
    rawValue: safeRaw,
    payloadType: params.payloadType,
    scannedAt: Date.now(),
  };

  if (Platform.OS === 'web') {
    return webAddBarcodeHistory(item);
  }

  const db = await getDb();
  await db.runAsync(
    'INSERT INTO barcode_history (id, format, raw_value, payload_type, scanned_at) VALUES (?, ?, ?, ?, ?)',
    [item.id, item.format, item.rawValue, item.payloadType, item.scannedAt]
  );
  return item;
}

export async function deleteBarcodeHistoryItem(id: string): Promise<void> {
  if (Platform.OS === 'web') {
    webDeleteBarcodeHistory(id);
    return;
  }
  const db = await getDb();
  await db.runAsync('DELETE FROM barcode_history WHERE id = ?', [id]);
}

export async function clearBarcodeHistory(): Promise<void> {
  if (Platform.OS === 'web') {
    webClearBarcodeHistory();
    return;
  }
  const db = await getDb();
  await db.execAsync('DELETE FROM barcode_history;');
}

export async function wipeAllDatabaseData(): Promise<void> {
  if (Platform.OS === 'web') {
    webWipeAll();
    return;
  }
  const db = await getDb();
  await db.execAsync('DELETE FROM pages; DELETE FROM documents; DELETE FROM barcode_history;');
}
