'use client';

import React, { useEffect, useState } from 'react';
import { BarChart3, Users, MessageSquare, Trash2, Send } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

interface AnalyticsPayload {
  metrics: {
    totalBookings: number;
    pendingBookings: number;
    completedBookings: number;
    revenueSsp: number;
    revenueUsd: number;
    reviewCount: number;
    staffCount: number;
  };
  reviews: {
    id: string;
    rating: number;
    comment: string;
    providerResponse?: string | null;
    user?: { email: string; profile?: { displayName?: string | null } | null } | null;
    service?: { title: string } | null;
  }[];
  staff: {
    id: string;
    title: string;
    business: { id: string; name: string };
    user: { id: string; email: string; profile?: { displayName?: string | null } | null };
  }[];
}

export function ProviderStaffAndReviews({
  businesses,
}: {
  businesses: { id: string; name: string }[];
}) {
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [staffBizId, setStaffBizId] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffTitle, setStaffTitle] = useState('Operations Manager');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);

  const loadAnalytics = () => {
    apiFetch<AnalyticsPayload>('/providers/me/analytics')
      .then(setData)
      .catch(() => {});
  };

  useEffect(() => {
    loadAnalytics();
  }, []);

  useEffect(() => {
    if (!staffBizId && businesses.length > 0) setStaffBizId(businesses[0].id);
  }, [businesses, staffBizId]);

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffBizId) return;
    setNotice(null);
    try {
      await apiFetch(`/providers/businesses/${staffBizId}/staff`, {
        method: 'POST',
        body: JSON.stringify({ email: staffEmail, title: staffTitle }),
      });
      setNotice(`Added ${staffEmail} as ${staffTitle}.`);
      setStaffEmail('');
      loadAnalytics();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to add staff member');
    }
  };

  const handleRemoveStaff = async (businessId: string, staffId: string) => {
    try {
      await apiFetch(`/providers/businesses/${businessId}/staff/${staffId}`, {
        method: 'DELETE',
      });
      setNotice('Staff member removed.');
      loadAnalytics();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to remove staff');
    }
  };

  const handleReplyReview = async (reviewId: string) => {
    const reply = (replyDrafts[reviewId] || '').trim();
    if (reply.length < 2) return;
    setNotice(null);
    try {
      await apiFetch(`/reviews/${reviewId}/respond`, {
        method: 'PATCH',
        body: JSON.stringify({ providerResponse: reply }),
      });
      setNotice('Published your response to customer review!');
      setReplyDrafts((prev) => ({ ...prev, [reviewId]: '' }));
      loadAnalytics();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to reply to review');
    }
  };

  const m = data?.metrics;

  return (
    <div className="mt-8 space-y-6">
      {notice && (
        <div className="rounded-2xl border border-nile-200 bg-nile-50 px-4 py-3 text-xs font-semibold text-nile-800">
          {notice}
        </div>
      )}

      {/* Business Sales & Booking Performance Strip */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2 text-slate-900">
          <BarChart3 className="h-5 w-5 text-nile-700" />
          <h2 className="text-lg font-extrabold">Business Sales &amp; Performance Analytics</h2>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl bg-slate-50 p-4">
            <p className="text-xs font-semibold text-slate-500">Total Bookings</p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">{m?.totalBookings ?? 0}</p>
            <p className="text-[11px] text-slate-500">{m?.pendingBookings ?? 0} pending action</p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-4">
            <p className="text-xs font-semibold text-slate-500">Confirmed Revenue (SSP)</p>
            <p className="mt-1 text-xl font-extrabold text-nile-800">
              SSP {(m?.revenueSsp ?? 0).toLocaleString()}
            </p>
            <p className="text-[11px] text-slate-500">
              USD ${(m?.revenueUsd ?? 0).toLocaleString()}
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-4">
            <p className="text-xs font-semibold text-slate-500">Customer Reviews</p>
            <p className="mt-1 text-2xl font-extrabold text-savanna-700">{m?.reviewCount ?? 0}</p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-4">
            <p className="text-xs font-semibold text-slate-500">Active Staff Accounts</p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">{m?.staffCount ?? 0}</p>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Manage Business Staff */}
        {businesses.length > 0 && (
          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2 text-slate-900">
              <Users className="h-5 w-5 text-nile-700" />
              <h2 className="text-lg font-extrabold">Business Staff Accounts</h2>
            </div>
            <form onSubmit={handleAddStaff} className="mt-4 space-y-2.5">
              <select
                value={staffBizId}
                onChange={(e) => setStaffBizId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              >
                {businesses.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  type="email"
                  value={staffEmail}
                  onChange={(e) => setStaffEmail(e.target.value)}
                  placeholder="Staff registered email"
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
                <input
                  required
                  value={staffTitle}
                  onChange={(e) => setStaffTitle(e.target.value)}
                  placeholder="Role (e.g. Receptionist)"
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <Button type="submit" size="sm">
                Assign Staff Member
              </Button>
            </form>

            <div className="mt-4 space-y-2">
              {(data?.staff || []).map((st) => (
                <div
                  key={st.id}
                  className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-bold text-slate-900">
                      {st.user.profile?.displayName || st.user.email}
                    </p>
                    <p className="text-slate-500">
                      {st.title} • {st.business.name}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveStaff(st.business.id, st.id)}
                    className="text-slate-400 hover:text-red-600"
                    title="Remove Staff"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Respond to Customer Reviews */}
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2 text-slate-900">
            <MessageSquare className="h-5 w-5 text-savanna-600" />
            <h2 className="text-lg font-extrabold">Customer Reviews &amp; Replies</h2>
          </div>
          <div className="mt-4 space-y-3">
            {(data?.reviews || []).length === 0 ? (
              <p className="text-xs text-slate-500">No customer reviews yet.</p>
            ) : (
              data?.reviews.slice(0, 6).map((rev) => (
                <div key={rev.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">
                      {rev.user?.profile?.displayName || rev.user?.email || 'Customer'} •{' '}
                      {rev.rating}★
                    </span>
                    {rev.service?.title && <Badge variant="nile">{rev.service.title}</Badge>}
                  </div>
                  <p className="mt-1 text-slate-700">{rev.comment}</p>
                  {rev.providerResponse ? (
                    <p className="mt-2 rounded-lg bg-white p-2 text-[11px] text-nile-800">
                      <strong>Your Reply:</strong> {rev.providerResponse}
                    </p>
                  ) : (
                    <div className="mt-2 flex gap-1.5">
                      <input
                        value={replyDrafts[rev.id] || ''}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({ ...prev, [rev.id]: e.target.value }))
                        }
                        placeholder="Write a reply to this customer..."
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                      <Button size="sm" onClick={() => handleReplyReview(rev.id)}>
                        <Send className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
