export function formatPriceCents(cents: number): string {
  if (!Number.isFinite(cents)) {
    return '$0';
  }

  const normalizedCents = Math.round(cents);
  const isNegative = normalizedCents < 0;
  const absCents = Math.abs(normalizedCents);
  const dollars = absCents / 100;
  const hasRemainder = absCents % 100 !== 0;

  const formatted = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: hasRemainder ? 2 : 0,
    maximumFractionDigits: hasRemainder ? 2 : 0,
  }).format(dollars);

  return isNegative ? `-${formatted}` : formatted;
}