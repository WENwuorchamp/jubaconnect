'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ShieldAlert,
  Globe,
  Menu,
  X,
  UserCircle2,
  LogOut,
  Compass,
  Sparkles,
  Bell,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { API_BASE_URL, apiFetch, getStoredTokens } from '@/lib/api';
import { SupportedLanguage } from '@/types';
import { cn } from '@/lib/cn';

const DESKTOP_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/explore', label: 'Explore' },
  { href: '/visitor', label: 'Visitor' },
  { href: '/healthcare', label: 'Health' },
  { href: '/map', label: 'Map' },
  { href: '/transport', label: 'Transport' },
  { href: '/accommodation', label: 'Stay' },
  { href: '/marketplace', label: 'Shop' },
  { href: '/food', label: 'Food' },
  { href: '/assistant', label: 'AI' },
];

export function Navbar() {
  const pathname = usePathname();
  const { user, language, setLanguage, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user) {
      setUnreadCount(0);
      return;
    }

    const fetchCount = () => {
      apiFetch<{ unreadCount: number }>('/communications/notifications')
        .then((res) => setUnreadCount(res.unreadCount || 0))
        .catch(() => {});
    };
    fetchCount();

    const { accessToken } = getStoredTokens();
    if (!accessToken || typeof EventSource === 'undefined') return;

    const stream = new EventSource(
      `${API_BASE_URL}/communications/stream?token=${encodeURIComponent(accessToken)}`
    );
    stream.addEventListener('notification:new', fetchCount);
    stream.addEventListener('message:new', fetchCount);
    stream.addEventListener('booking:update', fetchCount);

    return () => stream.close();
  }, [user]);

  return (
    <header className="sticky top-0 z-40 border-b border-nile-800 bg-nile-900/95 text-juba-surface shadow-md backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-savanna-600 text-white shadow-sm">
            <Compass className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <span className="block font-display text-lg font-extrabold tracking-tight text-juba-surface">
              Juba<span className="text-savanna-400">Connect</span>
            </span>
            <span className="hidden text-[10px] font-medium uppercase tracking-wider text-nile-200 sm:block">
              Juba Smart City
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-0.5 lg:flex">
          {DESKTOP_LINKS.map((item) => {
            const isActive =
              item.href === '/'
                ? pathname === '/'
                : pathname.startsWith(item.href.split('?')[0]);
            return (
              <Link
                key={item.label}
                href={item.href}
                className={cn(
                  'rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors',
                  isActive
                    ? 'bg-nile-700 text-savanna-100'
                    : 'text-nile-100 hover:bg-nile-800 hover:text-white'
                )}
              >
                {item.label === 'AI' ? (
                  <span className="inline-flex items-center gap-1">
                    <Sparkles className="h-3.5 w-3.5 text-savanna-400" />
                    {item.label}
                  </span>
                ) : (
                  item.label
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          {/* Emergency Shortcut */}
          <Link
            href="/emergency"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emergency-600 px-3 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-emergency-700"
            title="Juba Emergency Centre"
          >
            <ShieldAlert className="h-4 w-4" />
            <span className="hidden sm:inline">Emergency</span>
          </Link>

          {/* Language Switcher */}
          <div className="hidden items-center rounded-xl border border-nile-700 bg-nile-800 px-2 py-1.5 sm:flex">
            <Globe className="mr-1.5 h-3.5 w-3.5 text-savanna-400" />
            <select
              aria-label="Select Language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
              className="bg-transparent text-xs font-semibold text-juba-surface focus:outline-none"
            >
              <option value="en" className="bg-nile-900 text-white">EN</option>
              <option value="ar" className="bg-nile-900 text-white">العربية</option>
              <option value="juba_ar" className="bg-nile-900 text-white">Juba AR</option>
            </select>
          </div>

          {/* Auth / Provider */}
          {user ? (
            <div className="hidden items-center gap-1.5 md:flex">
              <Link
                href="/bookings"
                className="rounded-xl px-2.5 py-2 text-xs font-semibold text-nile-100 hover:bg-nile-800 hover:text-white"
              >
                Bookings
              </Link>
              <Link
                href="/messages"
                className="relative inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold text-nile-100 hover:bg-nile-800 hover:text-white"
                title="Live Notifications & Inbox"
              >
                <Bell className="h-4 w-4 text-savanna-400" />
                <span>Inbox</span>
                {unreadCount > 0 && (
                  <span className="ml-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-emergency-600 px-1 text-[10px] font-bold text-white">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-xl border border-savanna-400/40 bg-nile-800 px-3 py-2 text-xs font-semibold text-savanna-100 hover:bg-nile-700"
              >
                <UserCircle2 className="h-4 w-4 text-savanna-400" />
                <span>{user.profile?.firstName || 'Dashboard'}</span>
              </Link>
              <button
                onClick={() => logout()}
                className="rounded-xl p-2 text-nile-200 hover:bg-nile-800 hover:text-white"
                title="Sign Out"
                aria-label="Sign Out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="hidden items-center gap-2 md:flex">
              <Link
                href="/auth/register?role=BUSINESS_OWNER"
                className="rounded-xl px-3 py-2 text-xs font-semibold text-savanna-100 hover:bg-nile-800"
              >
                Become a Provider
              </Link>
              <Link
                href="/auth/login"
                className="rounded-xl bg-savanna-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-savanna-700"
              >
                Sign In
              </Link>
            </div>
          )}

          {/* Mobile Drawer Trigger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="rounded-xl p-2 text-nile-100 hover:bg-nile-800 lg:hidden"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Menu */}
      {mobileMenuOpen && (
        <div className="border-t border-nile-800 bg-nile-900 px-4 py-4 shadow-lg lg:hidden">
          <div className="flex flex-col gap-1">
            {DESKTOP_LINKS.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-nile-100 hover:bg-nile-800 hover:text-white"
              >
                {item.label}
              </Link>
            ))}
            <div className="my-2 border-t border-nile-800 pt-2">
              {user ? (
                <div className="flex items-center justify-between">
                  <Link
                    href="/dashboard"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-xl bg-savanna-600 px-4 py-2 text-sm font-semibold text-white"
                  >
                    My Dashboard ({user.primaryRole.replace('_', ' ')})
                  </Link>
                  <button
                    onClick={() => {
                      logout();
                      setMobileMenuOpen(false);
                    }}
                    className="text-sm font-medium text-nile-200"
                  >
                    Sign Out
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <Link
                    href="/auth/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex-1 rounded-xl bg-savanna-600 px-4 py-2.5 text-center text-sm font-semibold text-white"
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/auth/register?role=BUSINESS_OWNER"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex-1 rounded-xl border border-nile-700 bg-nile-800 px-4 py-2.5 text-center text-sm font-semibold text-nile-100"
                  >
                    Become a Provider
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
