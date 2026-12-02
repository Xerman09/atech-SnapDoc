import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { encryptBackupPayload } from '../../utils/backupCrypto';
import { sanitizeFilename } from '../../utils/fileValidation';
import { shareLocalFile } from '../export/exportService';
import {
  listBarcodeHistory,
  listDocuments,
  listPagesByDocument,
  listTrashDocuments,
} from './database';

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
