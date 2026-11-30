'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { CalendarDays, MapPin, Ticket, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { formatPrice } from '@/lib/cn';

interface EventItem {
  id: string;
  title: string;
  slug: string;
  description: string;
  category: string;
  venueName: string;
  venueAddress: string;
  startAt: string;
  ticketPrice: string | number;
  currency: 'SSP' | 'USD';
  isDemo: boolean;
}

interface TicketItem {
  id: string;
  ticketCode: string;
  quantity: number;
  totalPrice: string | number;
  currency: 'SSP' | 'USD';
  event: { title: string; venueName: string; startAt: string };
}

export default function EventsPage() {
  const { user } = useAuth();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [myTickets, setMyTickets] = useState<TicketItem[]>([]);
  const [search, setSearch] = useState('');
  const [bookingId, setBookingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    const qs = search.trim() ? `?q=${encodeURIComponent(search.trim())}` : '';
    apiFetch<EventItem[]>(`/events${qs}`).then(setEvents).catch(() => setEvents([]));
  }, [search]);

  useEffect(() => {
    if (!user) return;
    apiFetch<TicketItem[]>('/events/tickets/mine').then(setMyTickets).catch(() => {});
  }, [user]);

  const handleBookTicket = async (eventId: string) => {
    if (!user) return;
    setBookingId(eventId);
    setFeedback(null);
    try {
      const ticket = await apiFetch<TicketItem>(`/events/${eventId}/tickets`, {
        method: 'POST',
        body: JSON.stringify({ quantity: 1 }),
      });
      setMyTickets((prev) => [ticket, ...prev]);
      setFeedback(`Ticket issued! Code: ${ticket.ticketCode}`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to book ticket');
    } finally {
      setBookingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Badge variant="savanna">Module 12 • Events &amp; Entertainment</Badge>
          <h1 className="mt-2 text-3xl font-extrabold text-slate-900">
            Upcoming Events in Juba
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Discover conferences, cultural festivals, live music, and book instant digital tickets.
          </p>
        </div>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search events or venues..."
          className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm sm:w-72"
        />
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-900">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" /> {feedback}
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        {events.map((ev) => (
          <div
            key={ev.id}
            className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <Badge variant="savanna">{ev.category}</Badge>
                {ev.isDemo && <Badge variant="demo">Demo</Badge>}
              </div>
              <h2 className="mt-3 text-xl font-extrabold text-slate-900">{ev.title}</h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">{ev.description}</p>
              <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                <p className="flex items-center gap-1.5 font-semibold text-nile-800">
                  <CalendarDays className="h-4 w-4 text-nile-700" />
                  {new Date(ev.startAt).toLocaleString('en-US', {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
                <p className="flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-slate-400" />
                  {ev.venueName} • {ev.venueAddress}
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
              <span className="text-base font-extrabold text-nile-800">
                {formatPrice(ev.ticketPrice, ev.currency)}
              </span>
              {user ? (
                <Button
                  size="sm"
                  disabled={bookingId === ev.id}
                  onClick={() => handleBookTicket(ev.id)}
                >
                  <Ticket className="h-4 w-4" />
                  {bookingId === ev.id ? 'Issuing...' : 'Book Ticket'}
                </Button>
              ) : (
                <Link href="/auth/login">
                  <Button size="sm" variant="outline">Sign In to Book</Button>
                </Link>
              )}
            </div>
          </div>
        ))}
      </div>

      {user && myTickets.length > 0 && (
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
            <Ticket className="h-5 w-5 text-nile-700" /> My Event Tickets ({myTickets.length})
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {myTickets.map((t) => (
              <div key={t.id} className="rounded-2xl border border-nile-200 bg-nile-50/40 p-4 text-xs">
                <span className="font-mono text-sm font-extrabold text-nile-800">{t.ticketCode}</span>
                <p className="mt-1 font-bold text-slate-900">{t.event.title}</p>
                <p className="text-slate-600">
                  {t.event.venueName} • Qty: {t.quantity} •{' '}
                  {new Date(t.event.startAt).toLocaleDateString()}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
