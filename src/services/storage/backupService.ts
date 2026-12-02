import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { z } from 'zod';
import {
  decryptBackupPayload,
  encryptBackupPayload,
} from '../../utils/backupCrypto';
import { sanitizeFilename } from '../../utils/fileValidation';
import { shareLocalFile } from '../export/exportService';
import {
  addBarcodeHistoryItem,
  addPageToDocument,
  createDocument,
  listBarcodeHistory,
  listDocuments,
  listPagesByDocument,
  listTrashDocuments,
  togglePinDocument,
  updatePageOcrText,
} from './database';

const RestoredBackupSchema = z.object({
  version: z.literal(1),
  exportedAt: z.number(),
  documents: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      folder: z.enum(['General', 'Receipts', 'IDs', 'Work', 'School']).optional(),
      isPinned: z.boolean().optional(),
    })
  ),
  pagesByDoc: z.record(
    z.string(),
    z.array(
      z.object({
        originalUri: z.string(),
        processedUri: z.string(),
        filter: z.enum([
          'original',
          'magic_color',
          'notebook_clean',
          'erase_handwriting',
          'grayscale',
          'bw_scan',
          'receipt',
          'whiteboard',
          'eco_print',
        ]),
        adjustments: z.object({
          brightness: z.number(),
          contrast: z.number(),
          sharpness: z.number(),
        }).passthrough(),
        ocrText: z.string().optional(),
      })
    )
  ),
  barcodeHistory: z
    .array(
      z.object({
        format: z.string(),
        rawValue: z.string(),
        payloadType: z.enum([
          'url',
          'wifi',
          'vcard',
          'email',
          'phone',
          'product_barcode',
          'plain_text',
        ]),
      })
    )
    .optional(),
});

/**
 * Exports all local documents, page metadata/OCR text, and barcode history
 * into a passphrase-encrypted offline `.snapdoc` archive.
 */
export async function exportEncryptedSnapDocBackup(
  passphrase: string
): Promise<{ fileName: string; docCount: number }> {
  const [docs, trashed, barcodes] = await Promise.all([
    listDocuments(),
    listTrashDocuments(),
    listBarcodeHistory(),
  ]);

  const allDocs = [...docs, ...trashed];
  const pagesByDoc: Record<string, Awaited<ReturnType<typeof listPagesByDocument>>> = {};
  for (const d of allDocs) {
    pagesByDoc[d.id] = await listPagesByDocument(d.id);
  }

  const payload = JSON.stringify({
    version: 1,
    exportedAt: Date.now(),
    documents: allDocs,
    pagesByDoc,
    barcodeHistory: barcodes,
  });

  const encrypted = encryptBackupPayload(payload, passphrase);
  const stamp = new Date().toISOString().slice(0, 10);
  const fileName = sanitizeFilename(`snapdoc_backup_${stamp}.snapdoc`, 'snapdoc');

  if (Platform.OS === 'web') {
    const dataUri = `data:application/octet-stream;charset=utf-8,${encodeURIComponent(encrypted)}`;
    await shareLocalFile(dataUri, 'application/octet-stream', fileName);
    return { fileName, docCount: allDocs.length };
  }

  const dir = new Directory(Paths.document, 'exports');
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  const outFile = new File(dir, fileName);
  outFile.create({ intermediates: true, overwrite: true });
  await outFile.write(new TextEncoder().encode(encrypted));
  await shareLocalFile(outFile.uri, 'application/octet-stream', fileName);
  return { fileName, docCount: allDocs.length };
}

/**
 * Picks a local `.snapdoc` archive (or reads provided archive text), verifies MAC &
 * decrypts with the passphrase, and restores documents, OCR text, and barcode history.
 */
export async function restoreEncryptedSnapDocBackup(
  passphrase: string,
  encodedArchiveText?: string
): Promise<{ restoredDocs: number; restoredBarcodes: number }> {
  let rawEnvelope = encodedArchiveText?.trim() ?? '';

  if (!rawEnvelope) {
    if (Platform.OS === 'web') {
      throw new Error('Paste the contents of your .snapdoc backup file to restore on Web.');
    }
    const picked = await File.pickFileAsync(undefined, '*/*');
    const selectedFile = Array.isArray(picked) ? picked[0] : picked;
    if (!selectedFile) {
      throw new Error('No backup file selected.');
    }
    rawEnvelope = await selectedFile.text();
  }

  const plaintext = decryptBackupPayload(rawEnvelope, passphrase);
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(plaintext);
  } catch {
    throw new Error('Decrypted backup payload is not valid JSON.');
  }

  const validated = RestoredBackupSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw new Error('Backup schema validation failed.');
  }

  const { documents, pagesByDoc, barcodeHistory = [] } = validated.data;
  let restoredDocs = 0;

  for (const doc of documents) {
    const created = await createDocument(doc.title, doc.folder ?? 'General');
    if (doc.isPinned) {
      await togglePinDocument(created.id, true);
    }
    const pages = pagesByDoc[doc.id] ?? [];
    for (const p of pages) {
      const added = await addPageToDocument({
        documentId: created.id,
        originalUri: p.originalUri,
        processedUri: p.processedUri,
        filter: p.filter,
        adjustments: p.adjustments,
      });
      if (p.ocrText) {
        await updatePageOcrText(added.id, created.id, p.ocrText);
      }
    }
    restoredDocs++;
  }

  for (const bc of barcodeHistory) {
    await addBarcodeHistoryItem({
      format: bc.format,
      rawValue: bc.rawValue,
      payloadType: bc.payloadType,
    });
  }

  return {
    restoredDocs,
    restoredBarcodes: barcodeHistory.length,
  };
}
