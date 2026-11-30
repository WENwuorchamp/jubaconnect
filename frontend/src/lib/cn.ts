import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPrice(
  amount?: string | number | null,
  currency: 'SSP' | 'USD' = 'SSP',
  unit?: string | null
): string {
  if (amount === null || amount === undefined || amount === '') {
    return 'Request quote';
  }
  const num = Number(amount);
  if (Number.isNaN(num)) return 'Request quote';
  if (num === 0) return 'Free';

  const formatted = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: currency === 'USD' ? 2 : 0,
  }).format(num);

  return `${currency} ${formatted}${unit ? ` / ${unit}` : ''}`;
}
