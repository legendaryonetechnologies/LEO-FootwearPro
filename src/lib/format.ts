import { format, parseISO, isValid, isPast, differenceInCalendarDays } from 'date-fns';

export function formatInr(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatInrCompact(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (Math.abs(safe) >= 10000000) return `₹${(safe / 10000000).toFixed(2)} Cr`;
  if (Math.abs(safe) >= 100000) return `₹${(safe / 100000).toFixed(2)} L`;
  if (Math.abs(safe) >= 1000) return `₹${(safe / 1000).toFixed(1)}k`;
  return formatInr(safe);
}

export function formatNumber(val: number): string {
  const safe = Number.isFinite(val) ? val : 0;
  return new Intl.NumberFormat('en-IN').format(safe);
}

export function formatDateShort(dateStr?: string): string {
  if (!dateStr) return '—';
  const parsed = parseISO(dateStr);
  if (!isValid(parsed)) return dateStr;
  return format(parsed, 'dd MMM yyyy');
}

export function formatDateTime(dateStr?: string): string {
  if (!dateStr) return '—';
  const parsed = parseISO(dateStr);
  if (!isValid(parsed)) return dateStr;
  return format(parsed, 'dd MMM yyyy, HH:mm');
}

export function isOverdueDate(dateStr?: string): boolean {
  if (!dateStr) return false;
  const parsed = parseISO(dateStr);
  if (!isValid(parsed)) return false;
  return isPast(parsed) && differenceInCalendarDays(new Date(), parsed) > 0;
}

export function daysUntil(dateStr?: string): number | null {
  if (!dateStr) return null;
  const parsed = parseISO(dateStr);
  if (!isValid(parsed)) return null;
  return differenceInCalendarDays(parsed, new Date());
}

export function todayIso(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
