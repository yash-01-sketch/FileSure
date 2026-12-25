import { DisplayUnit } from './types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatCurrency(
  amountInr: number | null | undefined,
  unit: DisplayUnit,
  options?: { compact?: boolean; showSign?: boolean }
): string {
  if (amountInr === null || amountInr === undefined || !Number.isFinite(amountInr)) {
    return '—';
  }
  const abs = Math.abs(amountInr);
  const sign = amountInr < 0 ? '−' : options?.showSign && amountInr > 0 ? '+' : '';

  if (unit === 'crores') {
    const cr = abs / 10_000_000;
    const digits = cr >= 100 ? 1 : cr >= 1 ? 2 : cr >= 0.01 ? 2 : 4;
    return `${sign}₹${cr.toLocaleString('en-IN', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    })} Cr`;
  }

  if (unit === 'inr') {
    return `${sign}₹${Math.round(abs).toLocaleString('en-IN')}`;
  }

  // Lakhs default
  const lakhs = abs / 100_000;
  const digits = options?.compact
    ? lakhs >= 100
      ? 1
      : 2
    : lakhs >= 1000
      ? 1
      : 2;
  return `${sign}₹${lakhs.toLocaleString('en-IN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })} L`;
}

export function formatAxisCurrency(amountInr: number, unit: DisplayUnit): string {
  if (amountInr === 0) return '₹0';
  const sign = amountInr < 0 ? '−' : '';
  const abs = Math.abs(amountInr);

  if (unit === 'crores') {
    const cr = abs / 10_000_000;
    return `${sign}₹${cr >= 10 ? cr.toFixed(0) : cr.toFixed(1)}Cr`;
  }
  if (unit === 'inr') {
    if (abs >= 10_000_000) return `${sign}₹${(abs / 10_000_000).toFixed(1)}Cr`;
    if (abs >= 100_000) return `${sign}₹${(abs / 100_000).toFixed(0)}L`;
    return `${sign}₹${Math.round(abs / 1000)}k`;
  }
  const l = abs / 100_000;
  if (l >= 100) return `${sign}₹${Math.round(l)}L`;
  if (l >= 1) return `${sign}₹${l.toFixed(0)}L`;
  return `${sign}₹${l.toFixed(1)}L`;
}

export function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return 'Date missing';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return iso;
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (monthIdx < 0 || monthIdx > 11 || day < 1 || day > 31) return iso;
  return `${day} ${MONTHS[monthIdx]} ${year}`;
}

export function formatRawAmount(value: number | null | undefined, unit: string | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const u = (unit ?? '').toLowerCase();
  if (u === 'rupees' || u === 'inr') {
    return `₹${value.toLocaleString('en-IN')} (rupees)`;
  }
  if (u === 'crores' || u === 'crore' || u === 'cr') {
    return `${value.toLocaleString('en-IN')} crores`;
  }
  if (u === 'lakhs' || u === 'lakh' || u === 'lacs' || u === 'lac') {
    return `${value.toLocaleString('en-IN')} lakhs`;
  }
  return unit ? `${value.toLocaleString('en-IN')} ${unit}` : value.toLocaleString('en-IN');
}

export function formatPercent(value: number | null | undefined, showSign = false): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const sign = value < 0 ? '−' : showSign && value > 0 ? '+' : '';
  return `${sign}${Math.abs(value).toFixed(1)}%`;
}

export function formatFyLabel(fy: string): string {
  if (/^\d{4}-\d{2}$/.test(fy)) {
    return `FY ${fy}`;
  }
  return fy;
}

export function getUnitLabel(unit: DisplayUnit): string {
  if (unit === 'crores') return 'Crores (₹ Cr)';
  if (unit === 'inr') return 'Full rupees (₹)';
  return 'Lakhs (₹ L)';
}

export function downloadJsonFile(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function slugifyCompanyName(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'company-filings'
  );
}
