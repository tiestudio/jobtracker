import type { ApplicationEntry } from '../shared/types';

const COLUMNS: [keyof ApplicationEntry, string][] = [
  ['date', 'Date'],
  ['company', 'Company'],
  ['role', 'Role'],
  ['status', 'Status'],
  ['note', 'Note'],
  ['pageUrl', 'Job URL'],
  ['jobDescription', 'Job Description'],
];

function cell(value: string): string {
  // Values starting with = + - @ would run as formulas when the file is
  // opened in Excel/Sheets (job pages are untrusted text), so neutralize them.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function toCsv(entries: ApplicationEntry[]): string {
  const lines = [
    COLUMNS.map(([, title]) => cell(title)).join(','),
    ...entries.map((e) => COLUMNS.map(([key]) => cell(e[key] ?? '')).join(',')),
  ];
  // BOM so Excel opens accented characters correctly.
  return '﻿' + lines.join('\r\n');
}

export function downloadCsv(entries: ApplicationEntry[]): void {
  const blob = new Blob([toCsv(entries)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `job-applications-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
