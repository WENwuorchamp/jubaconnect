'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Compass, CalendarCheck, MapPin, User } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/cn';

export function MobileBottomNav() {
  const pathname = usePathname();
  const { user } = useAuth();

  const items = [
    { href: '/', label: 'Home', icon: Home },
    { href: '/explore', label: 'Explore', icon: Compass },
    { href: user ? '/bookings' : '/auth/login', label: 'Bookings', icon: CalendarCheck },
    { href: '/map', label: 'Map', icon: MapPin },
    { href: user ? '/dashboard' : '/auth/login', label: 'Profile', icon: User },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-nile-800 bg-nile-900/95 backdrop-blur-md md:hidden">
      <div className="grid grid-cols-5 py-2">
        {items.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.label}
              href={item.href}
              className={cn(
                'flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium',
                active ? 'text-savanna-400' : 'text-nile-200'
              )}
            >
              <Icon className={cn('h-5 w-5', active && 'text-savanna-400')} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
