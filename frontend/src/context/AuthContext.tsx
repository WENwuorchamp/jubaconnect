'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AuthUser, SupportedLanguage } from '@/types';
import { apiFetch, clearStoredTokens, getStoredTokens, setStoredTokens } from '@/lib/api';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  language: SupportedLanguage;
  setLanguage: (lang: SupportedLanguage) => void;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (payload: Record<string, unknown>) => Promise<{ user: AuthUser; devEmailVerificationToken?: string }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<AuthUser | null>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const LANG_KEY = 'jc_language';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [language, setLanguageState] = useState<SupportedLanguage>('en');

  const setLanguage = useCallback((lang: SupportedLanguage) => {
    setLanguageState(lang);
    if (typeof window !== 'undefined') {
      localStorage.setItem(LANG_KEY, lang);
      document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    }
  }, []);

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    const { accessToken } = getStoredTokens();
    if (!accessToken) {
      setUser(null);
      setLoading(false);
      return null;
    }
    try {
      const me = await apiFetch<AuthUser>('/auth/me');
      setUser(me);
      return me;
    } catch {
      clearStoredTokens();
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedLang = localStorage.getItem(LANG_KEY) as SupportedLanguage | null;
      if (savedLang && ['en', 'ar', 'juba_ar'].includes(savedLang)) {
        setLanguage(savedLang);
      }
    }
    refreshUser();
  }, [refreshUser, setLanguage]);

  const login = useCallback(async (email: string, password: string) => {
    const data = await apiFetch<{
      user: AuthUser;
      accessToken: string;
      refreshToken: string;
    }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setStoredTokens(data.accessToken, data.refreshToken);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (payload: Record<string, unknown>) => {
    const data = await apiFetch<{
      user: AuthUser;
      accessToken: string;
      refreshToken: string;
      devEmailVerificationToken?: string;
    }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setStoredTokens(data.accessToken, data.refreshToken);
    setUser(data.user);
    return {
      user: data.user,
      devEmailVerificationToken: data.devEmailVerificationToken,
    };
  }, []);

  const logout = useCallback(async () => {
    const { refreshToken } = getStoredTokens();
    try {
      await apiFetch('/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refreshToken }),
      });
    } catch {
      // Clear local session regardless
    }
    clearStoredTokens();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, loading, language, setLanguage, login, register, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
