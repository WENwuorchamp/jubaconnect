import React from 'react';
import { cn } from '@/lib/cn';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export function Button({
  className,
  variant = 'primary',
  size = 'md',
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-nile-500 focus:ring-offset-2 disabled:pointer-events-none disabled:opacity-50',
        {
          'bg-nile-700 text-juba-surface shadow-sm hover:bg-nile-800': variant === 'primary',
          'bg-savanna-600 text-white shadow-sm hover:bg-savanna-700': variant === 'secondary',
          'border border-juba-border bg-juba-surface text-juba-ink hover:bg-juba-subtle':
            variant === 'outline',
          'text-juba-ink hover:bg-juba-subtle': variant === 'ghost',
          'bg-emergency-600 text-white shadow-sm hover:bg-emergency-700': variant === 'danger',
        },
        {
          'px-3 py-1.5 text-xs': size === 'sm',
          'px-4 py-2.5 text-sm': size === 'md',
          'px-6 py-3 text-base': size === 'lg',
        },
        className
      )}
      {...props}
    />
  );
}
