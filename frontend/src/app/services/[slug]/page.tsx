'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, MapPin, Star, Clock, BadgeCheck, Phone, Heart, CalendarCheck, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { formatPrice } from '@/lib/cn';
import { ServiceListing } from '@/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/context/AuthContext';

export default function ServiceDetailPage() {
  const params = useParams<{ slug: string }>();
  const { user } = useAuth();
  const [service, setService] = useState<ServiceListing | null>(null);
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState(false);
  const [scheduledDate, setScheduledDate] = useState(
    new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  );
  const [timeSlot, setTimeSlot] = useState('10:00');
  const [notes, setNotes] = useState('');
  const [bookingRef, setBookingRef] = useState<string | null>(null);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [submittingBooking, setSubmittingBooking] = useState(false);

  const [reviews, setReviews] = useState<
    { id: string; rating: number; title?: string | null; comment: string; isVerifiedBooking: boolean; createdAt: string; user: { profile?: { displayName?: string | null } | null } }[]
  >([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewMsg, setReviewMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!params?.slug) return;
    apiFetch<ServiceListing>(`/directory/services/${params.slug}`)
      .then((svc) => {
        setService(svc);
        apiFetch<typeof reviews>(`/reviews?serviceId=${svc.id}`)
          .then(setReviews)
          .catch(() => {});
      })
      .catch(() => setService(null))
      .finally(() => setLoading(false));
  }, [params?.slug]);

  const handleSave = async () => {
    if (!service || !user) return;
    try {
      await apiFetch(`/favorites/${service.id}`, { method: 'POST' });
      setSaved(true);
    } catch {
      // Ignore error
    }
  };

  const handleBookService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!service || !user) return;
    setSubmittingBooking(true);
    setBookingError(null);
    try {
      const booking = await apiFetch<{ reference: string }>('/bookings', {
        method: 'POST',
        body: JSON.stringify({
          serviceId: service.id,
          bookingType: 'PROFESSIONAL_SERVICE',
          scheduledDate,
          scheduledTimeSlot: timeSlot,
          quantity: 1,
          customerNotes: notes || undefined,
        }),
      });
      setBookingRef(booking.reference);
      setNotes('');
    } catch (err) {
      setBookingError(err instanceof Error ? err.message : 'Unable to submit booking');
    } finally {
      setSubmittingBooking(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!service || !user) return;
    setReviewMsg(null);
    try {
      const created = await apiFetch<(typeof reviews)[number]>('/reviews', {
        method: 'POST',
        body: JSON.stringify({
          serviceId: service.id,
          rating: reviewRating,
          comment: reviewComment,
        }),
      });
      setReviews((prev) => [created, ...prev]);
      setReviewComment('');
      setReviewMsg('Thank you! Your review has been published.');
    } catch (err) {
      setReviewMsg(err instanceof Error ? err.message : 'Unable to post review');
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <div className="h-64 animate-pulse rounded-2xl bg-slate-200" />
      </div>
    );
  }

  if (!service) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Service not found</h1>
        <Link href="/explore" className="mt-4 inline-block">
          <Button variant="primary">Back to Directory</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <Link
        href="/explore"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-nile-700 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Explore Juba
      </Link>

      <div className="mt-6 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="bg-gradient-to-br from-nile-900 via-nile-800 to-slate-800 p-8 text-white">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="nile" className="border-white/20 bg-white/15 text-white">
              {service.category.name}
            </Badge>
            {service.isDemo && <Badge variant="demo">Demo Sample Listing</Badge>}
            <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold">
              <Clock className="h-3.5 w-3.5" />
              {service.isOpenNow ? 'Open now' : 'Currently closed'}
            </span>
          </div>

          <h1 className="mt-4 text-3xl font-extrabold">{service.title}</h1>
          <p className="mt-2 text-sm text-nile-100">{service.summary}</p>

          <div className="mt-6 flex flex-wrap items-center gap-6 text-sm">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-savanna-400" />
              {service.location?.addressLine || 'Juba City'} (
              {service.location?.neighbourhood?.name || 'Juba'})
            </span>
            <span className="inline-flex items-center gap-1.5 text-amber-300">
              <Star className="h-4 w-4 fill-amber-300" />
              {service.averageRating > 0 ? service.averageRating.toFixed(1) : 'New'} (
              {service.reviewCount} reviews)
            </span>
          </div>
        </div>

        <div className="grid gap-8 p-8 md:grid-cols-3">
          <div className="space-y-6 md:col-span-2">
            <div>
              <h2 className="text-lg font-bold text-slate-900">About This Service</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{service.description}</p>
            </div>

            {service.isDemo && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                <strong>Transparency Notice:</strong> This listing is demonstration seed data for
                local testing of JubaConnect. Verified real Juba providers will appear here once
                onboarded and approved by platform administrators.
              </div>
            )}

            {/* Verified Customer Reviews (Module 17) */}
            <div className="border-t border-slate-100 pt-6">
              <h2 className="text-lg font-bold text-slate-900">
                Customer Reviews ({reviews.length})
              </h2>

              {user && (
                <form onSubmit={handleReviewSubmit} className="mt-3 space-y-2.5 rounded-2xl bg-slate-50 p-4">
                  <div className="flex items-center gap-3 text-xs font-semibold text-slate-700">
                    <span>Rating:</span>
                    <select
                      value={reviewRating}
                      onChange={(e) => setReviewRating(Number(e.target.value))}
                      className="rounded-lg border border-slate-300 bg-white px-2 py-1"
                    >
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>{n} Stars</option>
                      ))}
                    </select>
                  </div>
                  <textarea
                    required
                    rows={2}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Share your honest experience with this service in Juba..."
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                  <Button type="submit" size="sm">Post Review</Button>
                  {reviewMsg && <p className="text-xs font-semibold text-nile-700">{reviewMsg}</p>}
                </form>
              )}

              <div className="mt-4 space-y-3">
                {reviews.length === 0 ? (
                  <p className="text-xs text-slate-500">No reviews yet. Be the first to review!</p>
                ) : (
                  reviews.map((rev) => (
                    <div key={rev.id} className="rounded-2xl border border-slate-200 p-4 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900">
                          {rev.user.profile?.displayName || 'JubaConnect User'}
                        </span>
                        <div className="flex items-center gap-2">
                          {rev.isVerifiedBooking && <Badge variant="success">Verified Booking</Badge>}
                          <span className="font-bold text-amber-600">{'★'.repeat(rev.rating)}</span>
                        </div>
                      </div>
                      <p className="mt-1.5 text-slate-600">{rev.comment}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Starting Price
              </p>
              <p className="mt-1 text-xl font-extrabold text-nile-800">
                {formatPrice(service.priceAmount, service.currency, service.priceUnit)}
              </p>
            </div>

            <div className="border-t border-slate-200 pt-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Provider
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-sm font-bold text-slate-900">
                {service.business ? (
                  <Link href={`/businesses/${service.business.slug}`} className="hover:text-nile-700 hover:underline">
                    {service.business.name}
                  </Link>
                ) : (
                  service.provider?.user?.profile?.displayName || 'JubaConnect Provider'
                )}
                {(service.business?.verificationStatus === 'VERIFIED' ||
                  service.provider?.verificationStatus === 'VERIFIED') && (
                  <BadgeCheck className="h-4 w-4 text-nile-600" />
                )}
              </p>
              {service.business?.phone && (
                <p className="mt-1 inline-flex items-center gap-1 text-xs text-slate-600">
                  <Phone className="h-3.5 w-3.5" /> {service.business.phone}
                </p>
              )}
            </div>

            <div className="space-y-3 border-t border-slate-200 pt-4">
              {bookingRef ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                  <p className="flex items-center gap-1.5 font-bold">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Booking Confirmed!
                  </p>
                  <p className="mt-1">
                    Reference: <strong className="font-mono">{bookingRef}</strong>
                  </p>
                  <Link href="/bookings" className="mt-2 inline-block font-bold text-nile-700 underline">
                    View in My Bookings
                  </Link>
                </div>
              ) : user ? (
                <form onSubmit={handleBookService} className="space-y-2.5">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <CalendarCheck className="h-4 w-4 text-nile-700" /> Request Booking
                  </p>
                  {bookingError && <p className="text-xs text-red-600">{bookingError}</p>}
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      required
                      value={scheduledDate}
                      onChange={(e) => setScheduledDate(e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="time"
                      value={timeSlot}
                      onChange={(e) => setTimeSlot(e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <input
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Notes for provider (optional)"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <Button type="submit" className="w-full" disabled={submittingBooking}>
                    {submittingBooking ? 'Booking...' : 'Confirm Booking Request'}
                  </Button>
                </form>
              ) : (
                <Link href="/auth/login" className="block">
                  <Button className="w-full">Sign In to Book / Save</Button>
                </Link>
              )}

              {user && (
                <Button variant="outline" className="w-full" onClick={handleSave} disabled={saved}>
                  <Heart className={`h-4 w-4 ${saved ? 'fill-rose-500 text-rose-500' : ''}`} />
                  {saved ? 'Saved to Favorites' : 'Save to Favorites'}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
