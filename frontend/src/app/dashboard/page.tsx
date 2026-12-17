'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ShieldCheck,
  Heart,
  AlertTriangle,
  BarChart3,
  PlusCircle,
  CheckCircle2,
  Building2,
  UserCircle2,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { AdminOperationsPanel } from '@/components/admin/AdminOperationsPanel';

interface CityReportItem {
  id: string;
  reference: string;
  category: string;
  title: string;
  locationText: string;
  status: string;
  createdAt: string;
}

interface FavoriteItem {
  id: string;
  service: {
    id: string;
    title: string;
    slug: string;
    category: { name: string };
    location?: { neighbourhood?: { name: string } | null } | null;
  };
}

interface AdminOverviewData {
  metrics: {
    totalUsers: number;
    totalBusinesses: number;
    totalServiceProviders: number;
    totalCategories: number;
    totalServices: number;
    totalBookings: number;
    pendingVerifications: number;
    openCityReports: number;
  };
  recentAuditLogs: {
    id: string;
    action: string;
    createdAt: string;
    actor?: { email: string; primaryRole: string } | null;
  }[];
}

interface AdminVerificationItem {
  id: string;
  entityType: string;
  status: string;
  documentUrls: string[];
  notes?: string | null;
  submittedBy: { email: string; profile?: { displayName?: string | null } | null };
  business?: { name: string } | null;
  provider?: { profession: string } | null;
}

interface SystemStatusData {
  integrations: {
    googleOAuthConfigured: boolean;
    googleCallbackUrl: string;
    gmailSmtpConfigured: boolean;
    mapsProvider: string;
    storageProvider: string;
    paymentMethods: string[];
  };
  dataCounts: {
    realServices: number;
    demoServices: number;
    realBusinesses: number;
    demoBusinesses: number;
    verifiedEmergency: number;
  };
}

export default function DashboardPage() {
  const router = useRouter();
  const { user, loading, logout } = useAuth();

  const [reports, setReports] = useState<CityReportItem[]>([]);
  const [favorites, setFavorites] = useState<FavoriteItem[]>([]);
  const [adminData, setAdminData] = useState<AdminOverviewData | null>(null);
  const [systemStatus, setSystemStatus] = useState<SystemStatusData | null>(null);
  const [verifications, setVerifications] = useState<AdminVerificationItem[]>([]);
  const [reviewMsg, setReviewMsg] = useState<string | null>(null);

  // Admin Real-Data Forms (replace placeholders without code!)
  const [emName, setEmName] = useState('');
  const [emCat, setEmCat] = useState('Police');
  const [emPhone, setEmPhone] = useState('');
  const [emAddr, setEmAddr] = useState('');

  const [annTitle, setAnnTitle] = useState('');
  const [annCat, setAnnCat] = useState('City Notice');
  const [annBody, setAnnBody] = useState('');

  const [evTitle, setEvTitle] = useState('');
  const [evCat, setEvCat] = useState('Community');
  const [evVenue, setEvVenue] = useState('');
  const [evDate, setEvDate] = useState(new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 16));
  const [evPrice, setEvPrice] = useState('0');
  const [adminPublishMsg, setAdminPublishMsg] = useState<string | null>(null);

  // City Report form state
  const [reportCategory, setReportCategory] = useState('DAMAGED_ROAD');
  const [reportTitle, setReportTitle] = useState('');
  const [reportLocation, setReportLocation] = useState('');
  const [reportDesc, setReportDesc] = useState('');
  const [reportStatusMsg, setReportStatusMsg] = useState<string | null>(null);

  // Admin dynamic category creation state
  const [catName, setCatName] = useState('');
  const [catSlug, setCatSlug] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catMsg, setCatMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/auth/login');
    }
  }, [loading, user, router]);

  useEffect(() => {
    if (!user) return;
    apiFetch<CityReportItem[]>('/civic/reports/mine').then(setReports).catch(() => {});
    apiFetch<FavoriteItem[]>('/favorites').then(setFavorites).catch(() => {});

    if (user.primaryRole === 'ADMIN' || user.roles.includes('ADMIN')) {
      apiFetch<AdminOverviewData>('/admin/overview').then(setAdminData).catch(() => {});
      apiFetch<SystemStatusData>('/admin/system-status').then(setSystemStatus).catch(() => {});
      apiFetch<AdminVerificationItem[]>('/admin/verifications').then(setVerifications).catch(() => {});
    }
  }, [user]);

  const handlePublishEmergency = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminPublishMsg(null);
    try {
      await apiFetch('/admin/emergency', {
        method: 'POST',
        body: JSON.stringify({
          serviceName: emName,
          category: emCat,
          phoneNumber: emPhone,
          address: emAddr || undefined,
        }),
      });
      setEmName('');
      setEmPhone('');
      setEmAddr('');
      setAdminPublishMsg('Real verified emergency hotline published to /emergency!');
    } catch (err) {
      setAdminPublishMsg(err instanceof Error ? err.message : 'Failed to publish emergency contact');
    }
  };

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminPublishMsg(null);
    try {
      await apiFetch('/admin/announcements', {
        method: 'POST',
        body: JSON.stringify({ title: annTitle, category: annCat, body: annBody }),
      });
      setAnnTitle('');
      setAnnBody('');
      setAdminPublishMsg('Real Juba City announcement published to the Homepage!');
    } catch (err) {
      setAdminPublishMsg(err instanceof Error ? err.message : 'Failed to publish announcement');
    }
  };

  const handlePublishEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminPublishMsg(null);
    try {
      await apiFetch('/admin/events', {
        method: 'POST',
        body: JSON.stringify({
          title: evTitle,
          category: evCat,
          description: `${evTitle} at ${evVenue}, Juba.`,
          venueName: evVenue,
          venueAddress: `${evVenue}, Juba, South Sudan`,
          startAt: new Date(evDate).toISOString(),
          ticketPrice: Number(evPrice) || 0,
        }),
      });
      setEvTitle('');
      setEvVenue('');
      setAdminPublishMsg('Real Juba event published to /events!');
    } catch (err) {
      setAdminPublishMsg(err instanceof Error ? err.message : 'Failed to publish event');
    }
  };

  const handleReviewVerification = async (id: string, decision: 'VERIFIED' | 'REJECTED') => {
    setReviewMsg(null);
    try {
      await apiFetch(`/admin/verifications/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          decision,
          reviewNotes: decision === 'VERIFIED' ? 'Approved by JubaConnect Admin' : 'Additional documents needed',
        }),
      });
      setVerifications((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status: decision } : item))
      );
      setReviewMsg(`Verification marked as ${decision}.`);
    } catch (err) {
      setReviewMsg(err instanceof Error ? err.message : 'Unable to update verification');
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setReportStatusMsg(null);
    try {
      const created = await apiFetch<CityReportItem>('/civic/reports', {
        method: 'POST',
        body: JSON.stringify({
          category: reportCategory,
          title: reportTitle,
          locationText: reportLocation,
          description: reportDesc,
        }),
      });
      setReports((prev) => [created, ...prev]);
      setReportTitle('');
      setReportLocation('');
      setReportDesc('');
      setReportStatusMsg(`Report ${created.reference} submitted successfully.`);
    } catch (err) {
      setReportStatusMsg(err instanceof Error ? err.message : 'Failed to submit report');
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setCatMsg(null);
    try {
      await apiFetch('/directory/categories', {
        method: 'POST',
        body: JSON.stringify({
          name: catName,
          slug: catSlug,
          description: catDesc,
          icon: 'LayoutGrid',
        }),
      });
      setCatMsg(`Category "${catName}" added dynamically to the live directory!`);
      setCatName('');
      setCatSlug('');
      setCatDesc('');
    } catch (err) {
      setCatMsg(err instanceof Error ? err.message : 'Failed to create category');
    }
  };

  const handleExportAnalyticsCsv = async () => {
    try {
      const analytics = await apiFetch<{
        topCategories: { name: string; serviceCount: number }[];
        topNeighbourhoods: { name: string; locations: number; cityReports: number }[];
      }>('/admin/analytics');

      const rows = [
        ['Section', 'Name', 'Metric 1', 'Metric 2'],
        ...analytics.topCategories.map((c) => ['Category', c.name, String(c.serviceCount), '']),
        ...analytics.topNeighbourhoods.map((n) => [
          'Neighbourhood',
          n.name,
          String(n.locations),
          String(n.cityReports),
        ]),
      ];
      const csv = rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `jubaconnect-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setReviewMsg('Unable to export analytics CSV');
    }
  };

  if (loading || !user) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-slate-500">
        Loading your JubaConnect dashboard...
      </div>
    );
  }

  const isAdmin = user.primaryRole === 'ADMIN' || user.roles.includes('ADMIN');

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-nile-700 text-white">
            <UserCircle2 className="h-8 w-8" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold text-slate-900">
                {user.profile?.displayName || `${user.profile?.firstName || ''} ${user.profile?.lastName || ''}`}
              </h1>
              <Badge variant="nile">{user.primaryRole.replace('_', ' ')}</Badge>
              {user.emailVerified ? (
                <Badge variant="success">Email Verified</Badge>
              ) : (
                <Badge variant="savanna">Verification Pending</Badge>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {user.email} • {user.profile?.neighbourhoodName || 'Juba City, South Sudan'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {['BUSINESS_OWNER', 'SERVICE_PROVIDER', 'ADMIN'].includes(user.primaryRole) && (
            <Link href="/provider">
              <Button variant="primary" size="sm">Provider Studio</Button>
            </Link>
          )}
          <Link href="/map">
            <Button variant="outline" size="sm">City Map</Button>
          </Link>
          <Link href="/explore">
            <Button variant="outline" size="sm">Explore Directory</Button>
          </Link>
          <Button variant="ghost" size="sm" onClick={() => logout().then(() => router.push('/'))}>
            Sign Out
          </Button>
        </div>
      </div>

      {/* ADMIN EXECUTIVE OVERVIEW */}
      {isAdmin && adminData && (
        <section className="space-y-6 rounded-3xl border border-nile-200 bg-nile-50/40 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-nile-700" />
              <h2 className="text-lg font-extrabold text-slate-900">
                Administrator Smart-City Overview
              </h2>
            </div>
            <Button size="sm" variant="outline" onClick={handleExportAnalyticsCsv}>
              Export Analytics CSV
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {[
              { label: 'Total Users', value: adminData.metrics.totalUsers },
              { label: 'Businesses', value: adminData.metrics.totalBusinesses },
              { label: 'Active Categories', value: adminData.metrics.totalCategories },
              { label: 'Active Services', value: adminData.metrics.totalServices },
              { label: 'Service Providers', value: adminData.metrics.totalServiceProviders },
              { label: 'Bookings', value: adminData.metrics.totalBookings },
              { label: 'Pending Verifications', value: adminData.metrics.pendingVerifications },
              { label: 'Open City Reports', value: adminData.metrics.openCityReports },
            ].map((stat) => (
              <div key={stat.label} className="rounded-2xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-medium text-slate-500">{stat.label}</p>
                <p className="mt-1 text-2xl font-extrabold text-nile-800">{stat.value}</p>
              </div>
            ))}
          </div>

          {/* Dynamic Category Creation (Requirement Section 3) */}
          <div className="grid gap-6 lg:grid-cols-2">
            <form
              onSubmit={handleCreateCategory}
              className="rounded-2xl border border-slate-200 bg-white p-5"
            >
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <PlusCircle className="h-4 w-4 text-nile-700" />
                Add Service Category Dynamically (No Code Change)
              </h3>
              <div className="mt-3 space-y-3">
                <input
                  required
                  value={catName}
                  onChange={(e) => {
                    setCatName(e.target.value);
                    setCatSlug(
                      e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, '-')
                        .replace(/^-|-$/g, '')
                    );
                  }}
                  placeholder="Category name (e.g., Solar & Clean Energy)"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
                <input
                  required
                  value={catSlug}
                  onChange={(e) => setCatSlug(e.target.value)}
                  placeholder="slug-name"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
                <textarea
                  required
                  rows={2}
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  placeholder="Short description of services in this category"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
                <Button type="submit" size="sm">Create Category</Button>
                {catMsg && <p className="text-xs font-semibold text-nile-700">{catMsg}</p>}
              </div>
            </form>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <ShieldCheck className="h-4 w-4 text-nile-700" />
                Recent Security Audit Logs
              </h3>
              <ul className="mt-3 max-h-52 divide-y divide-slate-100 overflow-y-auto text-xs">
                {adminData.recentAuditLogs.map((log) => (
                  <li key={log.id} className="flex items-center justify-between py-2">
                    <span className="font-semibold text-slate-800">{log.action}</span>
                    <span className="text-slate-500">
                      {log.actor?.email || 'System'} •{' '}
                      {new Date(log.createdAt).toLocaleTimeString()}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* System & Gmail Authentication Readiness Panel */}
          {systemStatus && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-bold text-slate-900">
                Live Production &amp; Gmail Authentication Status
              </h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="font-semibold text-slate-600">Google Sign-In (Gmail OAuth)</p>
                  <div className="mt-1">
                    <Badge variant={systemStatus.integrations.googleOAuthConfigured ? 'success' : 'savanna'}>
                      {systemStatus.integrations.googleOAuthConfigured ? 'Connected & Active' : 'Needs Client ID & Secret'}
                    </Badge>
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="font-semibold text-slate-600">Gmail SMTP Emails</p>
                  <div className="mt-1">
                    <Badge variant={systemStatus.integrations.gmailSmtpConfigured ? 'success' : 'savanna'}>
                      {systemStatus.integrations.gmailSmtpConfigured ? 'SMTP Active' : 'Console Fallback Mode'}
                    </Badge>
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="font-semibold text-slate-600">Real vs Demo Businesses</p>
                  <p className="mt-1 font-bold text-nile-800">
                    {systemStatus.dataCounts.realBusinesses} Real • {systemStatus.dataCounts.demoBusinesses} Demo
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="font-semibold text-slate-600">Verified Emergency Hotlines</p>
                  <p className="mt-1 font-bold text-nile-800">
                    {systemStatus.dataCounts.verifiedEmergency} Verified
                  </p>
                </div>
              </div>
              <p className="mt-2 text-[11px] text-slate-500">
                Google OAuth Callback URL: <code className="font-semibold">{systemStatus.integrations.googleCallbackUrl}</code>
              </p>
            </div>
          )}

          {/* Replace Civic Placeholders with Real Juba Data */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                Publish Real Civic Data (Replace Placeholders Directly)
              </h3>
              {adminPublishMsg && (
                <span className="text-xs font-semibold text-emerald-700">{adminPublishMsg}</span>
              )}
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              {/* Real Emergency Contact */}
              <form onSubmit={handlePublishEmergency} className="space-y-2 rounded-xl bg-slate-50 p-3.5 text-xs">
                <p className="font-bold text-emergency-700">1. Add Verified Emergency Hotline</p>
                <input
                  required
                  value={emName}
                  onChange={(e) => setEmName(e.target.value)}
                  placeholder="Service name (e.g., Juba Police Hotline)"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={emCat}
                    onChange={(e) => setEmCat(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1.5"
                  >
                    <option value="Police">Police</option>
                    <option value="Ambulance">Ambulance</option>
                    <option value="Fire">Fire</option>
                    <option value="Hospital">Hospital</option>
                  </select>
                  <input
                    required
                    value={emPhone}
                    onChange={(e) => setEmPhone(e.target.value)}
                    placeholder="Verified phone"
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5"
                  />
                </div>
                <input
                  value={emAddr}
                  onChange={(e) => setEmAddr(e.target.value)}
                  placeholder="Address (optional)"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
                <Button type="submit" size="sm" variant="danger" className="w-full">
                  Verify &amp; Publish Hotline
                </Button>
              </form>

              {/* Real City Announcement */}
              <form onSubmit={handlePublishAnnouncement} className="space-y-2 rounded-xl bg-slate-50 p-3.5 text-xs">
                <p className="font-bold text-nile-800">2. Publish Real City Announcement</p>
                <input
                  required
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="Announcement title"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
                <input
                  value={annCat}
                  onChange={(e) => setAnnCat(e.target.value)}
                  placeholder="Category (e.g., Infrastructure, Health)"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
                <textarea
                  required
                  rows={2}
                  value={annBody}
                  onChange={(e) => setAnnBody(e.target.value)}
                  placeholder="Official announcement details..."
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
                <Button type="submit" size="sm" className="w-full">
                  Publish Announcement
                </Button>
              </form>

              {/* Real Juba Event */}
              <form onSubmit={handlePublishEvent} className="space-y-2 rounded-xl bg-slate-50 p-3.5 text-xs">
                <p className="font-bold text-savanna-700">3. Publish Real Juba Event</p>
                <input
                  required
                  value={evTitle}
                  onChange={(e) => setEvTitle(e.target.value)}
                  placeholder="Event title"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    required
                    value={evVenue}
                    onChange={(e) => setEvVenue(e.target.value)}
                    placeholder="Venue name"
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5"
                  />
                  <input
                    type="number"
                    value={evPrice}
                    onChange={(e) => setEvPrice(e.target.value)}
                    placeholder="Ticket SSP (0=Free)"
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5"
                  />
                </div>
                <input
                  required
                  type="datetime-local"
                  value={evDate}
                  onChange={(e) => setEvDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
                <Button type="submit" size="sm" variant="secondary" className="w-full">
                  Publish Event
                </Button>
              </form>
            </div>
          </div>

          {/* Admin Verification Approval Queue (Phase 2) */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Business &amp; Provider Verification Queue ({verifications.length})
              </h3>
              {reviewMsg && <span className="text-xs font-semibold text-emerald-700">{reviewMsg}</span>}
            </div>
            {verifications.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                No verification requests submitted yet. Business owners and providers can submit
                documents from Provider Studio.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-slate-100">
                {verifications.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
                  >
                    <div className="text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">
                          {item.business?.name || item.provider?.profession || item.entityType}
                        </span>
                        <Badge
                          variant={
                            item.status === 'VERIFIED'
                              ? 'success'
                              : item.status === 'REJECTED'
                              ? 'danger'
                              : 'savanna'
                          }
                        >
                          {item.status}
                        </Badge>
                      </div>
                      <p className="mt-0.5 text-slate-500">
                        Submitted by {item.submittedBy.email} • Docs: {item.documentUrls.join(', ')}
                      </p>
                    </div>
                    {item.status === 'PENDING' && (
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => handleReviewVerification(item.id, 'VERIFIED')}
                        >
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => handleReviewVerification(item.id, 'REJECTED')}
                        >
                          Reject
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* ROLE WORKSPACE & CIVIC TOOLS */}
      <div className="grid gap-8 lg:grid-cols-2">
        {/* Community City Reporting (Module 15) */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-savanna-600" />
            <h2 className="text-lg font-extrabold text-slate-900">Report a Juba City Issue</h2>
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Report damaged roads, water outages, electricity interruptions, waste collection, or
            broken streetlights.
          </p>

          <form onSubmit={handleSubmitReport} className="mt-4 space-y-3">
            <select
              value={reportCategory}
              onChange={(e) => setReportCategory(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="DAMAGED_ROAD">Damaged Road</option>
              <option value="WATER_SUPPLY">Water Supply Problem</option>
              <option value="ELECTRICITY">Electricity Interruption</option>
              <option value="WASTE_COLLECTION">Waste Collection Problem</option>
              <option value="BROKEN_STREETLIGHT">Broken Streetlight</option>
              <option value="DRAINAGE">Drainage Problem</option>
              <option value="PUBLIC_SAFETY">Public Safety Concern</option>
            </select>
            <input
              required
              value={reportTitle}
              onChange={(e) => setReportTitle(e.target.value)}
              placeholder="Short summary (e.g., Broken streetlight on Airport Road)"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              required
              value={reportLocation}
              onChange={(e) => setReportLocation(e.target.value)}
              placeholder="Location / Neighbourhood (e.g., Hai Cinema near junction)"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <textarea
              required
              rows={3}
              value={reportDesc}
              onChange={(e) => setReportDesc(e.target.value)}
              placeholder="Describe the issue clearly..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <Button type="submit" size="sm">Submit City Report</Button>
            {reportStatusMsg && (
              <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" /> {reportStatusMsg}
              </p>
            )}
          </form>

          {reports.length > 0 && (
            <div className="mt-6 border-t border-slate-100 pt-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Your Submitted Reports
              </h3>
              <ul className="mt-2 space-y-2">
                {reports.map((r) => (
                  <li
                    key={r.id}
                    className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-900">{r.title}</p>
                      <p className="text-slate-500">
                        {r.reference} • {r.locationText}
                      </p>
                    </div>
                    <Badge variant="savanna">{r.status}</Badge>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Saved Favorites & Role Quick Info */}
        <div className="space-y-6">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2">
              <Heart className="h-5 w-5 text-rose-500" />
              <h2 className="text-lg font-extrabold text-slate-900">Saved Services &amp; Places</h2>
            </div>
            {favorites.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                You haven&apos;t saved any services yet. Click the heart icon on any listing while
                browsing JubaConnect.
              </p>
            ) : (
              <ul className="mt-4 space-y-2">
                {favorites.map((fav) => (
                  <li key={fav.id}>
                    <Link
                      href={`/services/${fav.service.slug}`}
                      className="flex items-center justify-between rounded-xl border border-slate-100 p-3 hover:border-nile-300"
                    >
                      <div>
                        <p className="text-sm font-bold text-slate-900">{fav.service.title}</p>
                        <p className="text-xs text-slate-500">
                          {fav.service.category.name} •{' '}
                          {fav.service.location?.neighbourhood?.name || 'Juba'}
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-nile-700">View</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-nile-700" />
              <h2 className="text-base font-extrabold text-slate-900">
                Role Capabilities ({user.primaryRole.replace('_', ' ')})
              </h2>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Your Phase 1 Foundation account is connected to PostgreSQL with JWT session rotation
              and RBAC authorization. Phase 2–4 modules (Interactive Map, Universal Booking Engine,
              Marketplace Checkout, Business Verification Uploads, and Payments) snap directly into
              this dashboard and normalized database schema.
            </p>
          </div>
        </div>
      </div>

      {/* Phase 6 Admin Governance & Moderation Suite */}
      {isAdmin && <AdminOperationsPanel />}
    </div>
  );
}
