import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { sanitizeFilename } from '../../utils/fileValidation';
import { normalizeExtractedText } from '../../utils/ocrText';
import { shareLocalFile } from '../export/exportService';

export {
  buildSearchablePdfLines,
  estimateDocumentTextStats,
  normalizeExtractedText,
  sanitizeForPdfStandardFont,
} from '../../utils/ocrText';

/**
 * Exports extracted text as a local `.txt` file offline and opens the share/save sheet.
 */
export async function exportTextToLocalFile(
  title: string,
  text: string
): Promise<{ uri: string }> {
  const normalized = normalizeExtractedText(text);
  const fileName = sanitizeFilename(`${title || 'extracted_text'}.txt`, 'txt');

  if (Platform.OS === 'web') {
    const dataUri = `data:text/plain;charset=utf-8,${encodeURIComponent(normalized)}`;
    await shareLocalFile(dataUri, 'text/plain', fileName);
    return { uri: dataUri };
  }

  const dir = new Directory(Paths.document, 'exports');
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  const outFile = new File(dir, fileName);
  outFile.create({ intermediates: true, overwrite: true });
  const bytes = new TextEncoder().encode(normalized);
  await outFile.write(bytes);
  await shareLocalFile(outFile.uri, 'text/plain', fileName);
  return { uri: outFile.uri };
}
