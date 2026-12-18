import * as XLSX from 'xlsx';
import type { NotepadExportArtifact } from '../shared/types';

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportRowsToExcel(
  rows: Array<Record<string, unknown>>,
  filename: string,
  sheetName = 'Results'
) {
  const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{ Message: 'No results' }]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const name = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  triggerDownload(
    new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    name
  );
}

export function rowsToCsvString(rows: Array<Record<string, unknown>>): string {
  if (!rows.length) return '';
  const headers = Object.keys(rows[0]);
  const esc = (v: unknown) => {
    const s = String(v ?? '');
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [
    headers.map(esc).join(','),
    ...rows.map((r) => headers.map((h) => esc(r[h])).join(',')),
  ].join('\n');
}

export function exportRowsToCsv(rows: Array<Record<string, unknown>>, filename: string) {
  const csv = '\uFEFF' + rowsToCsvString(rows);
  const name = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8' }), name);
}

export function rowsToTxtString(rows: Array<Record<string, unknown>>, title: string): string {
  const lines = [
    title,
    '='.repeat(title.length),
    `Generated: ${new Date().toISOString().slice(0, 19).replace('T', ' ')}`,
    `Total Rows: ${rows.length}`,
    '',
  ];
  if (!rows.length) {
    lines.push('No results.');
  } else {
    const headers = Object.keys(rows[0]);
    lines.push(headers.join(' | '));
    lines.push('-'.repeat(Math.min(120, Math.max(40, headers.join(' | ').length))));
    rows.forEach((r, idx) => {
      lines.push(`${idx + 1}. ` + headers.map((h) => String(r[h] ?? '')).join(' | '));
    });
  }
  return lines.join('\n');
}

export function exportRowsToTxt(rows: Array<Record<string, unknown>>, filename: string, title: string) {
  const txt = rowsToTxtString(rows, title);
  const name = filename.endsWith('.txt') ? filename : `${filename}.txt`;
  triggerDownload(new Blob([txt], { type: 'text/plain;charset=utf-8' }), name);
}

export function exportPlainText(text: string, filename: string) {
  const name = filename.endsWith('.txt') ? filename : `${filename}.txt`;
  triggerDownload(new Blob([text], { type: 'text/plain;charset=utf-8' }), name);
}

export function buildNotepadArtifact(
  rows: Array<Record<string, unknown>>,
  title: string,
  filename?: string
): NotepadExportArtifact {
  const stamp = new Date().toISOString().slice(0, 10);
  const safeName = (filename || `seo-report-${stamp}.txt`).replace(/[^a-zA-Z0-9._-]/g, '_');
  const finalName = safeName.endsWith('.txt') ? safeName : `${safeName}.txt`;
  const content = rowsToTxtString(rows, title);
  return {
    id: `txt-${Date.now()}`,
    filename: finalName,
    sizeBytes: new Blob([content]).size,
    lineCount: content.split('\n').length,
    content,
    createdAt: new Date().toISOString(),
  };
}

export async function parseUploadedSpreadsheetOrList(
  file: File
): Promise<{ rows: Array<Record<string, string>>; urls: string[] }> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });
    const rows = json.map((r) => {
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(r)) out[k] = String(v ?? '');
      return out;
    });
    const keys = rows[0] ? Object.keys(rows[0]) : [];
    const urlKey = keys.find((k) => /url|website|domain|site/i.test(k)) || keys[0];
    const urls = urlKey
      ? Array.from(new Set(rows.map((r) => r[urlKey]?.trim()).filter(Boolean)))
      : [];
    return { rows, urls };
  }

  const text = await file.text();
  if (lower.endsWith('.csv')) {
    const wb = XLSX.read(text, { type: 'string' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });
    const rows = json.map((r) => {
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(r)) out[k] = String(v ?? '');
      return out;
    });
    const keys = rows[0] ? Object.keys(rows[0]) : [];
    const urlKey = keys.find((k) => /url|website|domain|site/i.test(k)) || keys[0];
    const urls = urlKey
      ? Array.from(new Set(rows.map((r) => r[urlKey]?.trim()).filter(Boolean)))
      : [];
    return { rows, urls };
  }

  // Plain TXT lines
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim().replace(/^["']|["']$/g, ''))
    .filter((l) => l && !/^(url|website|domain)$/i.test(l));
  return {
    rows: lines.map((u) => ({ URL: u })),
    urls: Array.from(new Set(lines)),
  };
}
