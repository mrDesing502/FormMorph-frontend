const decimal = new Intl.NumberFormat('es-GT', { maximumFractionDigits: 2 });
const signed = new Intl.NumberFormat('es-GT', { maximumFractionDigits: 0, signDisplay: 'exceptZero' });

export const formatNumber = (value: number) => decimal.format(value);
export const formatNps = (value: number) => signed.format(Math.round(value));

export function formatPercent(part: number, whole: number): string {
  if (whole <= 0) return '—';
  const percent = (part / whole) * 100;
  return percent > 0 && percent < 0.5 ? '<1 %' : `${Math.round(percent)} %`;
}
