import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { buildMonthReportHtml, MonthReportInput } from '../utils/monthReport';

/**
 * Renders the month's statement to a PDF named "Hisab-statement-2026-11.pdf" and opens the share
 * sheet (save to Files, WhatsApp, email, print). Throws when sharing is not available.
 */
export async function shareMonthReport(input: MonthReportInput): Promise<void> {
  // A4 at 72 dpi.
  const { uri } = await Print.printToFileAsync({ html: buildMonthReportHtml(input), width: 595, height: 842 });
  let shareUri = uri;
  try {
    const named = new File(Paths.cache, `Hisab-statement-${input.monthYear}.pdf`);
    await new File(uri).move(named, { overwrite: true });
    shareUri = named.uri;
  } catch {
    // Keep the generated file name if renaming fails.
  }
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device');
  await Sharing.shareAsync(shareUri, {
    mimeType: 'application/pdf',
    UTI: 'com.adobe.pdf',
    dialogTitle: `Hisab statement ${input.monthYear}`,
  });
}
