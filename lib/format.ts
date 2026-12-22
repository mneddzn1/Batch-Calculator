export function fmt(n: number, digits = 3) {
  return n.toLocaleString('en-US', { maximumFractionDigits: digits });
}
export function money(n: number, currency: string) {
  const c = currency.trim();
  const digits = Number.isInteger(n) ? 0 : 2; // 30 EGP, but 16.50 EGP
  const text = n.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: 2 });
  return text + (c ? ` ${c}` : '');
}
export function date(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Cairo' });
}
