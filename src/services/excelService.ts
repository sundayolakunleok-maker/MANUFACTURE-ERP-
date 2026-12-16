import writeXlsxFile, { type Row } from 'write-excel-file/browser';
import type { ErpDataset } from '../types/erp';

export async function exportRowsToExcel(
  sheetTitle: string,
  filePrefix: string,
  rows: Record<string, string | number | boolean | null | undefined>[]
): Promise<void> {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);

  const headerRow: Row = headers.map((h) => ({
    value: h.replace(/_/g, ' '),
    fontWeight: 'bold' as const,
    backgroundColor: '#1E3A8A',
    color: '#FFFFFF',
    align: 'left' as const,
  }));

  const dataRows: Row[] = rows.map((row, idx) =>
    headers.map((h) => {
      const raw = row[h];
      const bg = idx % 2 === 1 ? '#F8FAFC' : undefined;
      if (typeof raw === 'number' && Number.isFinite(raw)) {
        return {
          type: Number,
          value: raw,
          backgroundColor: bg,
        };
      }
      if (typeof raw === 'boolean') {
        return {
          type: Boolean,
          value: raw,
          backgroundColor: bg,
        };
      }
      return {
        type: String,
        value: raw === null || raw === undefined ? '' : String(raw),
        backgroundColor: bg,
      };
    })
  );

  const columns = headers.map((header) => {
    const maxLen = rows.reduce((max, row) => {
      const val = row[header] ?? '';
      return Math.max(max, String(val).length);
    }, header.length);
    return { width: Math.min(maxLen + 4, 42) };
  });

  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  await writeXlsxFile([headerRow, ...dataRows], {
    sheet: sheetTitle.slice(0, 31),
    columns,
  }).toFile(`${filePrefix.replace(/\s+/g, '_')}_${stamp}.xlsx`);
}

export function downloadPlantBackupJson(
  dataset: ErpDataset,
  companyName = 'Manufacturing_ERP'
): void {
  const payload = {
    exportedAt: new Date().toISOString(),
    version: '2.0',
    companyName,
    data: dataset,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  a.href = url;
  a.download = `${companyName.replace(/\s+/g, '_')}_Snapshot_${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
