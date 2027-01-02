const PHONE = /^\+[\d\s()-]+$/;

/**
 * A spreadsheet runs a cell that starts like a formula, and customers
 * choose their own names: the apostrophe makes it text.
 */
const cell = (value: string) => {
  const safe = /^[=+\-@\t\r]/.test(value) && !PHONE.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
};

/** With the mark that lets Excel read Hebrew. */
export const toCsv = (rows: string[][]): string =>
  `\uFEFF${rows.map((row) => row.map(cell).join(',')).join('\n')}`;

export function downloadCsv(filename: string, content: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
