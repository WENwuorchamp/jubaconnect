'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, MessageSquare, Receipt, Send, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { API_BASE_URL, apiFetch, getStoredTokens } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { formatPrice } from '@/lib/cn';

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

interface MessageItem {
  id: string;
  body: string;
  createdAt: string;
  sender: { id: string; email: string; profile?: { displayName?: string | null } | null };
  recipient: { id: string; email: string; profile?: { displayName?: string | null } | null };
}

interface PaymentItem {
  id: string;
  receiptNumber?: string | null;
  amount: string | number;
  commissionFee: string | number;
  currency: 'SSP' | 'USD';
  method: string;
  status: string;
  createdAt: string;
  booking?: { reference: string } | null;
  order?: { orderNumber: string } | null;
  foodOrder?: { orderNumber: string } | null;
}

export default function MessagesInboxPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [tab, setTab] = useState<'notifications' | 'messages' | 'payments'>('notifications');

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [payments, setPayments] = useState<PaymentItem[]>([]);

  const [recipientEmail, setRecipientEmail] = useState('business@demo.jubaconnect.local');
  const [messageBody, setMessageBody] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadAll = async () => {
    const [notifRes, msgRes, payRes] = await Promise.all([
      apiFetch<{ items: NotificationItem[]; unreadCount: number }>('/communications/notifications').catch(() => ({
        items: [],
        unreadCount: 0,
      })),
      apiFetch<MessageItem[]>('/communications/messages').catch(() => []),
      apiFetch<PaymentItem[]>('/payments/mine').catch(() => []),
    ]);
    setNotifications(notifRes.items);
    setMessages(msgRes);
    setPayments(payRes);
  };

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/auth/login');
      return;
    }
    if (!user) return;
    loadAll();

    const { accessToken } = getStoredTokens();
    if (!accessToken || typeof EventSource === 'undefined') return;
    const stream = new EventSource(
      `${API_BASE_URL}/communications/stream?token=${encodeURIComponent(accessToken)}`
    );
    stream.addEventListener('message:new', () => loadAll());
    stream.addEventListener('notification:new', () => loadAll());
    return () => stream.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, loading]);

  const handleMarkAllRead = async () => {
    await apiFetch('/communications/notifications/read-all', { method: 'PATCH' });
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      const sent = await apiFetch<MessageItem>('/communications/messages', {
        method: 'POST',
        body: JSON.stringify({ recipientEmail, body: messageBody }),
      });
      setMessages((prev) => [sent, ...prev]);
      setMessageBody('');
      setFeedback('Message sent!');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to send message');
    }
  };

  if (loading || !user) {
    return <div className="p-12 text-center text-sm text-slate-500">Loading Inbox...</div>;
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <Badge variant="nile">Modules 16 &amp; 18 • Communications &amp; Receipts</Badge>
        <h1 className="mt-2 text-3xl font-extrabold text-slate-900">
          Notifications, Messages &amp; Payment Receipts
        </h1>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { key: 'notifications' as const, label: `Notifications (${notifications.length})`, icon: Bell },
          { key: 'messages' as const, label: `Messages (${messages.length})`, icon: MessageSquare },
          { key: 'payments' as const, label: `Receipts (${payments.length})`, icon: Receipt },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold ${
                tab === item.key
                  ? 'bg-nile-700 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-4 w-4" /> {item.label}
            </button>
          );
        })}
      </div>

      {tab === 'notifications' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button variant="outline" size="sm" onClick={handleMarkAllRead}>
              Mark All Read
            </Button>
          </div>
          {notifications.length === 0 ? (
            <p className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No notifications yet.
            </p>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`rounded-2xl border p-4 ${
                  n.isRead ? 'border-slate-200 bg-white' : 'border-nile-300 bg-nile-50/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900">{n.title}</span>
                  <span className="text-[11px] text-slate-500">
                    {new Date(n.createdAt).toLocaleString()}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600">{n.body}</p>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'messages' && (
        <div className="grid gap-6 lg:grid-cols-5">
          <form
            onSubmit={handleSendMessage}
            className="space-y-3 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2"
          >
            <h2 className="text-base font-extrabold text-slate-900">Message a Provider / User</h2>
            {feedback && (
              <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" /> {feedback}
              </p>
            )}
            <input
              type="email"
              required
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              placeholder="Recipient email"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <textarea
              required
              rows={3}
              value={messageBody}
              onChange={(e) => setMessageBody(e.target.value)}
              placeholder="Write your inquiry or reply..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <Button type="submit" size="sm" className="w-full">
              <Send className="h-3.5 w-3.5" /> Send Message
            </Button>
          </form>

          <div className="space-y-3 lg:col-span-3">
            {messages.length === 0 ? (
              <p className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                No messages yet.
              </p>
            ) : (
              messages.map((m) => (
                <div key={m.id} className="rounded-2xl border border-slate-200 bg-white p-4 text-xs">
                  <div className="flex items-center justify-between text-slate-500">
                    <span>
                      <strong className="text-slate-800">
                        {m.sender.profile?.displayName || m.sender.email}
                      </strong>{' '}
                      → {m.recipient.profile?.displayName || m.recipient.email}
                    </span>
                    <span>{new Date(m.createdAt).toLocaleString()}</span>
                  </div>
                  <p className="mt-2 text-sm text-slate-800">{m.body}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'payments' && (
        <div className="space-y-3">
          {payments.length === 0 ? (
            <p className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No payment receipts yet. Pay for any booking from the Bookings page.
            </p>
          ) : (
            payments.map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-nile-700">
                      {p.receiptNumber || p.id.slice(0, 8)}
                    </span>
                    <Badge variant={p.status === 'PAID' ? 'success' : 'savanna'}>{p.status}</Badge>
                    <Badge variant="default">{p.method.replace('_', ' ')}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Ref: {p.booking?.reference || p.order?.orderNumber || p.foodOrder?.orderNumber || 'Direct'} •{' '}
                    {new Date(p.createdAt).toLocaleString()}
                  </p>
                </div>
                <span className="text-base font-extrabold text-nile-800">
                  {formatPrice(p.amount, p.currency)}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
