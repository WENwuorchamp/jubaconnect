'use client';

import React, { useEffect, useState } from 'react';
import {
  Users,
  AlertTriangle,
  FolderPlus,
  MessageSquareWarning,
  Megaphone,
  Ban,
  CheckCircle2,
  EyeOff,
  Eye,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

interface AdminUserRow {
  id: string;
  email: string;
  primaryRole: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED';
  profile?: { firstName: string; lastName: string } | null;
}

interface AdminReportRow {
  id: string;
  reference: string;
  category: string;
  title: string;
  locationText: string;
  status: string;
  reporter?: { email: string } | null;
}

interface AdminReviewRow {
  id: string;
  rating: number;
  comment: string;
  isFlagged: boolean;
  isVisible: boolean;
  user?: { email: string } | null;
  business?: { name: string } | null;
  service?: { title: string } | null;
}

interface AdminAdRow {
  id: string;
  title: string;
  placement: string;
  status: string;
  endsAt: string;
  business: { id: string; name: string };
}

export function AdminOperationsPanel() {
  const [tab, setTab] = useState<'users' | 'reports' | 'categories' | 'reviews' | 'ads'>('users');
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [reports, setReports] = useState<AdminReportRow[]>([]);
  const [reviews, setReviews] = useState<AdminReviewRow[]>([]);
  const [ads, setAds] = useState<AdminAdRow[]>([]);
  const [businesses, setBusinesses] = useState<{ id: string; name: string }[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  // New Category state
  const [catName, setCatName] = useState('');
  const [catSlug, setCatSlug] = useState('');
  const [catDesc, setCatDesc] = useState('');

  // New Advertisement state
  const [adBizId, setAdBizId] = useState('');
  const [adTitle, setAdTitle] = useState('');
  const [adPlacement, setAdPlacement] = useState('HOMEPAGE_BANNER');
  const [adDays, setAdDays] = useState('30');

  const loadAll = async () => {
    const [uRes, repRes, revRes, adRes, bizRes] = await Promise.all([
      apiFetch<{ items: AdminUserRow[] }>('/admin/users?limit=30').catch(() => ({ items: [] })),
      apiFetch<AdminReportRow[]>('/admin/reports').catch(() => []),
      apiFetch<AdminReviewRow[]>('/admin/reviews').catch(() => []),
      apiFetch<AdminAdRow[]>('/admin/advertisements').catch(() => []),
      apiFetch<{ items?: { id: string; name: string }[] } | { id: string; name: string }[]>('/providers/businesses?limit=30').catch(() => []),
    ]);
    setUsers(uRes.items || []);
    setReports(repRes || []);
    setReviews(revRes || []);
    setAds(adRes || []);
    const bizList = Array.isArray(bizRes) ? bizRes : bizRes?.items || [];
    setBusinesses(bizList);
    if (!adBizId && bizList.length > 0) setAdBizId(bizList[0].id);
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleUserStatus = async (u: AdminUserRow) => {
    const next = u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      await apiFetch(`/admin/users/${u.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next }),
      });
      setMsg(`User ${u.email} is now ${next}.`);
      loadAll();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Unable to update user status');
    }
  };

  const updateReportStatus = async (id: string, status: string) => {
    try {
      await apiFetch(`/admin/reports/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setMsg(`City report updated to ${status}. Reporter notified.`);
      loadAll();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Unable to update report');
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/directory/categories', {
        method: 'POST',
        body: JSON.stringify({
          name: catName,
          slug:
            catSlug ||
            catName
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '-')
              .replace(/^-|-$/g, ''),
          description: catDesc,
          icon: 'Compass',
        }),
      });
      setMsg(`Dynamic category "${catName}" created without code changes!`);
      setCatName('');
      setCatSlug('');
      setCatDesc('');
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Unable to create category');
    }
  };

  const toggleReviewVisibility = async (rev: AdminReviewRow) => {
    try {
      await apiFetch(`/admin/reviews/${rev.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isVisible: !rev.isVisible, isFlagged: false }),
      });
      setMsg(`Review ${rev.isVisible ? 'hidden' : 'restored'}.`);
      loadAll();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Unable to moderate review');
    }
  };

  const handleCreateAd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/admin/advertisements', {
        method: 'POST',
        body: JSON.stringify({
          businessId: adBizId,
          title: adTitle,
          placement: adPlacement,
          daysDuration: Number(adDays || 30),
          status: 'ACTIVE',
        }),
      });
      setMsg(`Advertisement "${adTitle}" launched!`);
      setAdTitle('');
      loadAll();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Unable to create advertisement');
    }
  };

  const toggleAdStatus = async (ad: AdminAdRow) => {
    const next = ad.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE';
    try {
      await apiFetch(`/admin/advertisements/${ad.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next }),
      });
      setMsg(`Advertisement "${ad.title}" is now ${next}.`);
      loadAll();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Unable to update ad');
    }
  };

  return (
    <section className="mt-8 rounded-3xl border border-nile-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">
            Platform Governance &amp; Moderation Suite
          </h2>
          <p className="text-xs text-slate-500">
            Manage users, resolve city complaints, add categories, moderate reviews &amp; run ads
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'users', label: `Users (${users.length})`, icon: Users },
            { id: 'reports', label: `Complaints (${reports.length})`, icon: AlertTriangle },
            { id: 'categories', label: 'Add Category', icon: FolderPlus },
            { id: 'reviews', label: `Reviews (${reviews.length})`, icon: MessageSquareWarning },
            { id: 'ads', label: `Ads (${ads.length})`, icon: Megaphone },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as typeof tab)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  tab === t.id
                    ? 'bg-nile-800 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" /> {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {msg && (
        <div className="mt-4 rounded-xl border border-nile-200 bg-nile-50 px-4 py-2.5 text-xs font-semibold text-nile-800">
          {msg}
        </div>
      )}

      {/* TAB 1: USERS */}
      {tab === 'users' && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 uppercase text-slate-500">
                <th className="pb-2">User</th>
                <th className="pb-2">Role</th>
                <th className="pb-2">Status</th>
                <th className="pb-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-2.5">
                    <p className="font-bold text-slate-900">
                      {u.profile ? `${u.profile.firstName} ${u.profile.lastName}` : u.email}
                    </p>
                    <p className="text-slate-500">{u.email}</p>
                  </td>
                  <td className="py-2.5">
                    <Badge variant="nile">{u.primaryRole}</Badge>
                  </td>
                  <td className="py-2.5">
                    <Badge variant={u.status === 'ACTIVE' ? 'success' : 'danger'}>{u.status}</Badge>
                  </td>
                  <td className="py-2.5 text-right">
                    {u.primaryRole !== 'ADMIN' && (
                      <Button
                        size="sm"
                        variant={u.status === 'ACTIVE' ? 'secondary' : 'primary'}
                        onClick={() => toggleUserStatus(u)}
                      >
                        {u.status === 'ACTIVE' ? (
                          <>
                            <Ban className="mr-1 h-3.5 w-3.5 text-red-600" /> Suspend
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Activate
                          </>
                        )}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 2: CITY REPORTS / COMPLAINTS */}
      {tab === 'reports' && (
        <div className="mt-4 space-y-2.5">
          {reports.length === 0 ? (
            <p className="py-4 text-xs text-slate-500">No resident city complaints filed yet.</p>
          ) : (
            reports.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs"
              >
                <div>
                  <p className="font-bold text-slate-900">
                    {r.reference}: {r.title}
                  </p>
                  <p className="text-slate-600">
                    {r.category} • {r.locationText} • Reporter: {r.reporter?.email || 'Resident'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="savanna">{r.status}</Badge>
                  <select
                    value={r.status}
                    onChange={(e) => updateReportStatus(r.id, e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold"
                  >
                    <option value="SUBMITTED">SUBMITTED</option>
                    <option value="ACKNOWLEDGED">ACKNOWLEDGED</option>
                    <option value="ASSIGNED">ASSIGNED</option>
                    <option value="IN_PROGRESS">IN_PROGRESS</option>
                    <option value="RESOLVED">RESOLVED</option>
                    <option value="CLOSED">CLOSED</option>
                  </select>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 3: DYNAMIC CATEGORY CREATOR */}
      {tab === 'categories' && (
        <form onSubmit={handleCreateCategory} className="mt-4 grid max-w-2xl gap-3 sm:grid-cols-2">
          <input
            required
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            placeholder="New Category Name (e.g. Solar & Renewable Energy)"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            value={catSlug}
            onChange={(e) => setCatSlug(e.target.value)}
            placeholder="URL Slug (optional, auto-generated)"
            className="rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm"
          />
          <textarea
            required
            rows={2}
            value={catDesc}
            onChange={(e) => setCatDesc(e.target.value)}
            placeholder="Description of services included in this category..."
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
          />
          <div>
            <Button type="submit" size="sm">
              Create Dynamic Category
            </Button>
          </div>
        </form>
      )}

      {/* TAB 4: REVIEW MODERATION */}
      {tab === 'reviews' && (
        <div className="mt-4 space-y-2.5">
          {reviews.length === 0 ? (
            <p className="py-4 text-xs text-slate-500">No customer reviews submitted yet.</p>
          ) : (
            reviews.map((rev) => (
              <div
                key={rev.id}
                className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900">
                      {rev.rating}★ — {rev.service?.title || rev.business?.name || 'Listing'}
                    </span>
                    {rev.isFlagged && <Badge variant="danger">FLAGGED</Badge>}
                    {!rev.isVisible && <Badge variant="default">HIDDEN</Badge>}
                  </div>
                  <p className="mt-1 text-slate-700">{rev.comment}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">By {rev.user?.email}</p>
                </div>
                <Button size="sm" variant="secondary" onClick={() => toggleReviewVisibility(rev)}>
                  {rev.isVisible ? (
                    <>
                      <EyeOff className="mr-1 h-3.5 w-3.5" /> Hide
                    </>
                  ) : (
                    <>
                      <Eye className="mr-1 h-3.5 w-3.5" /> Restore
                    </>
                  )}
                </Button>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 5: ADVERTISEMENTS */}
      {tab === 'ads' && (
        <div className="mt-4 space-y-4">
          <form onSubmit={handleCreateAd} className="grid gap-2.5 sm:grid-cols-4">
            <select
              required
              value={adBizId}
              onChange={(e) => setAdBizId(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
            >
              {businesses.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <input
              required
              value={adTitle}
              onChange={(e) => setAdTitle(e.target.value)}
              placeholder="Promotion Headline"
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <select
              value={adPlacement}
              onChange={(e) => setAdPlacement(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
            >
              <option value="HOMEPAGE_BANNER">Homepage Banner</option>
              <option value="EXPLORE_FEATURED">Explore Featured</option>
              <option value="VISITOR_GUIDE">Visitor Hub Spotlight</option>
            </select>
            <div className="flex gap-2">
              <input
                type="number"
                min="1"
                max="365"
                value={adDays}
                onChange={(e) => setAdDays(e.target.value)}
                className="w-20 rounded-xl border border-slate-300 px-2.5 py-2 text-xs"
                title="Duration in days"
              />
              <Button type="submit" size="sm" className="flex-1">
                Launch Ad
              </Button>
            </div>
          </form>

          <div className="space-y-2">
            {ads.map((ad) => (
              <div
                key={ad.id}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs"
              >
                <div>
                  <p className="font-bold text-slate-900">
                    {ad.title} ({ad.business.name})
                  </p>
                  <p className="text-slate-500">
                    {ad.placement} • Ends {new Date(ad.endsAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={ad.status === 'ACTIVE' ? 'success' : 'default'}>{ad.status}</Badge>
                  <Button size="sm" variant="secondary" onClick={() => toggleAdStatus(ad)}>
                    {ad.status === 'ACTIVE' ? 'Pause' : 'Resume'}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
