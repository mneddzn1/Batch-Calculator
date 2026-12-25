import type { Draft } from '../core/types.ts';

/** Quotes a CSV cell. Text that a spreadsheet would run as a formula is made harmless. */
const cell = (v: string) => {
  const safe = /^[=+\-@\t\r]/.test(v) && !/^-?[\d.]+$/.test(v) ? `'${v}` : v;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

/** The recipe as a CSV file. It opens in Excel, and "Upload recipe" can read it back. */
export function toCsv(d: Draft): string {
  const rows = [
    ['Recipe name', d.name], ['Bottles', d.bottles], ['Bottle size (ml)', d.bottleMl], ['Extra (%)', d.overage],
    ['Currency', d.currency], ['Selling price', d.sellingPrice],
    ['Gas and electricity', d.energyCost], ['Delivery', d.deliveryCost], ['Your work', d.laborCost],
  ].filter(([, v]) => v !== '');
  rows.push([], ['Item', 'Per bottle', 'Unit', 'Pack size', 'Pack unit', 'Pack price', 'Price type']);
  for (const i of d.ingredients) {
    if (i.name.trim()) rows.push([i.name, i.amount, i.unit, i.packSize, i.packUnit, i.packPrice, i.estimated ? 'estimated' : '']);
  }
  return rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}

/** Starts a download in the browser. */
export function downloadRecipe(d: Draft) {
  // The first character tells Excel the file is UTF-8, so Arabic shows correctly.
  const url = URL.createObjectURL(new Blob(['\ufeff', toCsv(d)], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${d.name.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'recipe'}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
