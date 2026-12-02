import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { ScannedPage } from '../../types/scanner';
import {
  buildCsvFromPages,
  buildWordCompatibleDoc,
} from '../../utils/convertHelpers';
import { sanitizeFilename } from '../../utils/fileValidation';
import { shareLocalFile } from './exportService';

export async function exportDocumentAsWordOffline(
  title: string,
  pages: ScannedPage[]
): Promise<{ uri: string }> {
  const htmlDoc = buildWordCompatibleDoc(title, pages);
  const fileName = sanitizeFilename(`${title || 'document'}.doc`, 'doc');

  if (Platform.OS === 'web') {
    const dataUri = `data:application/msword;charset=utf-8,${encodeURIComponent(htmlDoc)}`;
    await shareLocalFile(dataUri, 'application/msword', fileName);
    return { uri: dataUri };
  }

  const dir = new Directory(Paths.document, 'exports');
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  const outFile = new File(dir, fileName);
  outFile.create({ intermediates: true, overwrite: true });
  await outFile.write(new TextEncoder().encode(htmlDoc));
  await shareLocalFile(outFile.uri, 'application/msword', fileName);
  return { uri: outFile.uri };
}

export async function exportDocumentAsCsvOffline(
  title: string,
  pages: ScannedPage[]
): Promise<{ uri: string }> {
  const csv = buildCsvFromPages(pages);
  const fileName = sanitizeFilename(`${title || 'spreadsheet'}.csv`, 'csv');

  if (Platform.OS === 'web') {
    const dataUri = `data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`;
    await shareLocalFile(dataUri, 'text/csv', fileName);
    return { uri: dataUri };
  }

  const dir = new Directory(Paths.document, 'exports');
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  const outFile = new File(dir, fileName);
  outFile.create({ intermediates: true, overwrite: true });
  await outFile.write(new TextEncoder().encode(csv));
  await shareLocalFile(outFile.uri, 'text/csv', fileName);
  return { uri: outFile.uri };
}
