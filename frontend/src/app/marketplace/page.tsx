'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ShoppingBag, ShoppingCart, Trash2, CheckCircle2, Package } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { formatPrice } from '@/lib/cn';

interface ProductItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  price: string | number;
  currency: 'SSP' | 'USD';
  isDemo: boolean;
  productCategory: { id: string; name: string; slug: string };
  business: { id: string; name: string; slug: string };
  inventory?: { quantityAvailable: number } | null;
}

interface CartItemRecord {
  id: string;
  productId: string;
  quantity: number;
  product: {
    id: string;
    name: string;
    price: string | number;
    currency: 'SSP' | 'USD';
    business: { name: string };
  };
}

export default function MarketplacePage() {
  const { user } = useAuth();
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [cartItems, setCartItems] = useState<CartItemRecord[]>([]);
  const [search, setSearch] = useState('');
  const [fulfillmentType, setFulfillmentType] = useState<'DELIVERY' | 'PICKUP'>('DELIVERY');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [checkingOut, setCheckingOut] = useState(false);

  const loadProducts = (q = '') => {
    const qs = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
    apiFetch<ProductItem[]>(`/marketplace/products${qs}`)
      .then(setProducts)
      .catch(() => setProducts([]));
  };

  const loadCart = () => {
    if (!user) return;
    apiFetch<{ items: CartItemRecord[] }>('/marketplace/cart')
      .then((c) => setCartItems(c.items || []))
      .catch(() => setCartItems([]));
  };

  useEffect(() => {
    loadProducts(search);
  }, [search]);

  useEffect(() => {
    loadCart();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const handleAddToCart = async (productId: string) => {
    if (!user) return;
    setFeedback(null);
    const existing = cartItems.find((i) => i.productId === productId);
    const nextQty = (existing?.quantity || 0) + 1;
    try {
      await apiFetch('/marketplace/cart/items', {
        method: 'POST',
        body: JSON.stringify({ productId, quantity: nextQty }),
      });
      await loadCart();
      setFeedback('Item added to your JubaConnect cart.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to add item');
    }
  };

  const handleRemoveItem = async (productId: string) => {
    try {
      await apiFetch(`/marketplace/cart/items/${productId}`, { method: 'DELETE' });
      await loadCart();
    } catch {
      // Ignore
    }
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckingOut(true);
    setFeedback(null);
    try {
      const orders = await apiFetch<{ orderNumber: string }[]>('/marketplace/orders/checkout', {
        method: 'POST',
        body: JSON.stringify({
          fulfillmentType,
          deliveryAddress: fulfillmentType === 'DELIVERY' ? deliveryAddress : undefined,
        }),
      });
      setCartItems([]);
      setDeliveryAddress('');
      loadProducts(search);
      setFeedback(
        `Checkout complete! Order(s) ${orders.map((o) => o.orderNumber).join(', ')} created.`
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Checkout failed');
    } finally {
      setCheckingOut(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Badge variant="nile">Module 6 • Local E-Commerce &amp; Retail</Badge>
          <h1 className="mt-2 text-3xl font-extrabold text-slate-900">Juba Marketplace</h1>
          <p className="mt-1 text-sm text-slate-600">
            Shop electronics, solar power kits, groceries, and household goods with live inventory
            tracking and pickup or delivery across Juba.
          </p>
        </div>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search products or sellers..."
          className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm sm:w-72"
        />
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-900">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          <span>{feedback}</span>
          <Link href="/bookings" className="ml-auto underline">Track Orders</Link>
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-3">
        {/* Products Grid */}
        <div className="grid gap-5 sm:grid-cols-2 lg:col-span-2">
          {products.map((p) => {
            const stock = p.inventory?.quantityAvailable ?? 0;
            return (
              <div
                key={p.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="nile">{p.productCategory.name}</Badge>
                    {p.isDemo && <Badge variant="demo">Demo</Badge>}
                  </div>
                  <h2 className="mt-3 text-base font-extrabold text-slate-900">{p.name}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{p.description}</p>
                  <p className="mt-2 text-xs text-slate-500">
                    Seller: <strong className="text-slate-700">{p.business.name}</strong>
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                  <div>
                    <p className="text-base font-extrabold text-nile-800">
                      {formatPrice(p.price, p.currency)}
                    </p>
                    <p className="flex items-center gap-1 text-[11px] text-slate-500">
                      <Package className="h-3 w-3" /> {stock} in stock
                    </p>
                  </div>

                  {user ? (
                    <Button
                      size="sm"
                      disabled={stock <= 0}
                      onClick={() => handleAddToCart(p.id)}
                    >
                      <ShoppingBag className="h-3.5 w-3.5" /> Add to Cart
                    </Button>
                  ) : (
                    <Link href="/auth/login">
                      <Button size="sm" variant="outline">Sign In</Button>
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Shopping Cart & Checkout */}
        <div className="h-fit rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
            <ShoppingCart className="h-5 w-5 text-nile-700" /> Your Cart ({cartItems.length})
          </h2>

          {!user ? (
            <p className="mt-4 text-xs text-slate-500">
              <Link href="/auth/login" className="font-bold text-nile-700 underline">
                Sign in
              </Link>{' '}
              to add products to your cart and place orders.
            </p>
          ) : cartItems.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500">Your shopping cart is empty.</p>
          ) : (
            <form onSubmit={handleCheckout} className="mt-4 space-y-4">
              <ul className="divide-y divide-slate-100">
                {cartItems.map((item) => (
                  <li key={item.id} className="flex items-start justify-between gap-2 py-2.5 text-xs">
                    <div>
                      <p className="font-bold text-slate-900">{item.product.name}</p>
                      <p className="text-slate-500">
                        Qty {item.quantity} × {formatPrice(item.product.price, item.product.currency)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(item.productId)}
                      className="text-slate-400 hover:text-red-600"
                      aria-label="Remove item"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>

              <div className="space-y-2 border-t border-slate-100 pt-3">
                <label className="block text-xs font-semibold text-slate-700">Fulfillment</label>
                <div className="grid grid-cols-2 gap-2">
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
              </div>

              {fulfillmentType === 'DELIVERY' && (
                <input
                  required
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="Delivery address in Juba (e.g., Munuki Block C)"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              )}

              <Button type="submit" className="w-full" disabled={checkingOut}>
                {checkingOut ? 'Processing Checkout...' : 'Place Order'}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
