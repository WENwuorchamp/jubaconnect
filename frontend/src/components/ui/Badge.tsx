import React from 'react';
import { cn } from '@/lib/cn';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'default' | 'nile' | 'savanna' | 'success' | 'danger' | 'demo';
  className?: string;
}

export function Badge({ children, variant = 'default', className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold',
        {
          'bg-slate-100 text-slate-700': variant === 'default',
          'border border-nile-200 bg-nile-50 text-nile-700': variant === 'nile',
          'border border-savanna-400/40 bg-savanna-50 text-savanna-700': variant === 'savanna',
          'border border-emerald-200 bg-emerald-50 text-emerald-700': variant === 'success',
          'border border-emergency-100 bg-emergency-50 text-emergency-700': variant === 'danger',
          'border border-amber-300 bg-amber-100 text-[10px] uppercase tracking-wider text-amber-900':
            variant === 'demo',
        },
        className
      )}
    >
      {children}
    </span>
  );
}
