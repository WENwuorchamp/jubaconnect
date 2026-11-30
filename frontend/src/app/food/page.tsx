'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { UtensilsCrossed, Clock, CheckCircle2, Plus, Minus } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { formatPrice } from '@/lib/cn';

interface MenuItem {
  id: string;
  name: string;
  category: string;
  description?: string | null;
  price: string | number;
  currency: 'SSP' | 'USD';
}

interface RestaurantItem {
  id: string;
  cuisineTypes: string[];
  supportsDelivery: boolean;
  supportsPickup: boolean;
  estimatedPrepMinutes: number;
  deliveryFee: string | number;
  currency: 'SSP' | 'USD';
  isOpen: boolean;
  isDemo: boolean;
  business: {
    name: string;
    slug: string;
    tagline?: string | null;
    locations?: { neighbourhood?: { name: string } | null }[];
  };
  menus: MenuItem[];
}

export default function FoodOrderingPage() {
  const { user } = useAuth();
  const [restaurants, setRestaurants] = useState<RestaurantItem[]>([]);
  const [selectedRestId, setSelectedRestId] = useState<string | null>(null);
  const [basket, setBasket] = useState<Record<string, number>>({});
  const [fulfillmentType, setFulfillmentType] = useState<'DELIVERY' | 'PICKUP'>('DELIVERY');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiFetch<RestaurantItem[]>('/food/restaurants')
      .then((list) => {
        setRestaurants(list);
        if (list[0]) setSelectedRestId(list[0].id);
      })
      .catch(() => setRestaurants([]));
  }, []);

  const activeRestaurant = restaurants.find((r) => r.id === selectedRestId) || restaurants[0];

  const adjustQty = (menuId: string, delta: number) => {
    setBasket((prev) => {
      const next = Math.max(0, (prev[menuId] || 0) + delta);
      const copy = { ...prev };
      if (next === 0) delete copy[menuId];
      else copy[menuId] = next;
      return copy;
    });
  };

  const basketLines =
    activeRestaurant?.menus
      .filter((m) => (basket[m.id] || 0) > 0)
      .map((m) => ({ menu: m, quantity: basket[m.id] })) || [];

  const subtotal = basketLines.reduce(
    (sum, line) => sum + Number(line.menu.price) * line.quantity,
    0
  );
  const deliveryFee =
    fulfillmentType === 'DELIVERY' && activeRestaurant ? Number(activeRestaurant.deliveryFee) : 0;

  const handleOrderFood = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activeRestaurant || basketLines.length === 0) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const created = await apiFetch<{ orderNumber: string }>('/food/orders', {
        method: 'POST',
        body: JSON.stringify({
          restaurantId: activeRestaurant.id,
          fulfillmentType,
          deliveryAddress: fulfillmentType === 'DELIVERY' ? deliveryAddress : undefined,
          items: basketLines.map((l) => ({ menuId: l.menu.id, quantity: l.quantity })),
        }),
      });
      setBasket({});
      setDeliveryAddress('');
      setFeedback(`Food order ${created.orderNumber} placed! Track it in Bookings.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to place food order');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <Badge variant="savanna">Module 7 • Restaurants &amp; Digital Menus</Badge>
        <h1 className="mt-2 text-3xl font-extrabold text-slate-900">
          Juba Food Ordering &amp; Delivery
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Order South Sudanese local cuisine and international dishes for delivery or pickup across
          Juba.
        </p>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-900">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          <span>{feedback}</span>
          <Link href="/bookings" className="ml-auto underline">Track Food Orders</Link>
        </div>
      )}

      {activeRestaurant ? (
        <div className="grid gap-8 lg:grid-cols-3">
          {/* Menu List */}
          <div className="space-y-4 lg:col-span-2">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <UtensilsCrossed className="h-5 w-5 text-savanna-600" />
                  <h2 className="text-xl font-extrabold text-slate-900">
                    {activeRestaurant.business.name}
                  </h2>
                </div>
                {activeRestaurant.isDemo && <Badge variant="demo">Demo</Badge>}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {activeRestaurant.cuisineTypes.join(' • ')} •{' '}
                <Clock className="inline h-3.5 w-3.5" /> ~{activeRestaurant.estimatedPrepMinutes} mins
                • Delivery fee:{' '}
                {formatPrice(activeRestaurant.deliveryFee, activeRestaurant.currency)}
              </p>

              <div className="mt-5 divide-y divide-slate-100">
                {activeRestaurant.menus.map((item) => {
                  const qty = basket[item.id] || 0;
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-4 py-4 first:pt-0 last:pb-0"
                    >
                      <div>
                        <Badge variant="default">{item.category}</Badge>
                        <h3 className="mt-1 text-sm font-bold text-slate-900">{item.name}</h3>
                        {item.description && (
                          <p className="mt-0.5 text-xs text-slate-500">{item.description}</p>
                        )}
                        <p className="mt-1 text-sm font-extrabold text-nile-800">
                          {formatPrice(item.price, item.currency)}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        {qty > 0 && (
                          <button
                            type="button"
                            onClick={() => adjustQty(item.id, -1)}
                            className="rounded-lg border border-slate-300 p-1.5 hover:bg-slate-100"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {qty > 0 && <span className="w-5 text-center text-sm font-bold">{qty}</span>}
                        <button
                          type="button"
                          onClick={() => adjustQty(item.id, 1)}
                          className="rounded-lg bg-nile-700 p-1.5 text-white hover:bg-nile-800"
                          aria-label="Add menu item"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Food Order Basket */}
          <form
            onSubmit={handleOrderFood}
            className="h-fit space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <h2 className="text-lg font-extrabold text-slate-900">Your Food Order</h2>
            {basketLines.length === 0 ? (
              <p className="text-xs text-slate-500">Select dishes from the menu to start an order.</p>
            ) : (
              <>
                <ul className="space-y-2 text-xs">
                  {basketLines.map((l) => (
                    <li key={l.menu.id} className="flex justify-between">
                      <span>
                        {l.quantity}× {l.menu.name}
                      </span>
                      <span className="font-bold">
                        {formatPrice(Number(l.menu.price) * l.quantity, l.menu.currency)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
                  {(['DELIVERY', 'PICKUP'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setFulfillmentType(mode)}
                      className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                        fulfillmentType === mode
                          ? 'border-nile-600 bg-nile-50 text-nile-800'
                          : 'border-slate-200 text-slate-600'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>

                {fulfillmentType === 'DELIVERY' && (
                  <input
                    required
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="Juba delivery address..."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                )}

                <div className="space-y-1 border-t border-slate-100 pt-3 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span>{formatPrice(subtotal, activeRestaurant.currency)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Delivery Fee</span>
                    <span>{formatPrice(deliveryFee, activeRestaurant.currency)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-extrabold text-slate-900">
                    <span>Total</span>
                    <span>{formatPrice(subtotal + deliveryFee, activeRestaurant.currency)}</span>
                  </div>
                </div>

                {user ? (
                  <Button type="submit" className="w-full" disabled={submitting}>
                    {submitting ? 'Placing Order...' : 'Confirm Food Order'}
                  </Button>
                ) : (
                  <Link href="/auth/login" className="block">
                    <Button type="button" className="w-full">
                      Sign In to Order Food
                    </Button>
                  </Link>
                )}
              </>
            )}
          </form>
        </div>
      ) : (
        <p className="text-sm text-slate-500">No restaurants seeded yet.</p>
      )}
    </div>
  );
}
