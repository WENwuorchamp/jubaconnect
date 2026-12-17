import React from 'react';
import Link from 'next/link';
import { Compass, ShieldAlert, MapPin } from 'lucide-react';

export function Footer() {
  return (
    <footer className="mt-20 border-t border-nile-800 bg-nile-900 pb-24 pt-14 text-nile-100 md:pb-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5 text-white">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-nile-600">
                <Compass className="h-5 w-5" />
              </div>
              <div>
                <p className="text-lg font-extrabold tracking-tight">JubaConnect</p>
                <p className="text-xs text-slate-400">One City. One Platform. Every Service.</p>
              </div>
            </div>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-400">
              An integrated Smart City digital platform connecting residents, visitors, local
              businesses, independent service providers, and public institutions across Juba City,
              South Sudan.
            </p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs text-slate-300">
              <MapPin className="h-3.5 w-3.5 text-savanna-400" />
              <span>Juba, Central Equatoria State, South Sudan</span>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white">Platform</h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href="/explore" className="hover:text-white">Explore All 25 Categories</Link></li>
              <li><Link href="/visitor" className="hover:text-white">Visitor &amp; Tourist Guide</Link></li>
              <li><Link href="/healthcare" className="hover:text-white">Healthcare &amp; Hospitals</Link></li>
              <li><Link href="/map" className="hover:text-white">Interactive Juba Map</Link></li>
              <li><Link href="/transport" className="hover:text-white">Transportation &amp; Airport</Link></li>
              <li><Link href="/accommodation" className="hover:text-white">Accommodation &amp; Real Estate</Link></li>
              <li><Link href="/marketplace" className="hover:text-white">Marketplace &amp; Food Delivery</Link></li>
              <li><Link href="/events" className="hover:text-white">Events &amp; Tickets</Link></li>
              <li><Link href="/jobs" className="hover:text-white">Jobs &amp; Internships</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white">Civic &amp; Account</h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link href="/emergency" className="inline-flex items-center gap-1.5 font-semibold text-red-400 hover:text-red-300">
                  <ShieldAlert className="h-4 w-4" />
                  Emergency Centre
                </Link>
              </li>
              <li><Link href="/government" className="hover:text-white">Government &amp; Public Services</Link></li>
              <li><Link href="/bookings" className="hover:text-white">My Bookings &amp; Orders</Link></li>
              <li><Link href="/messages" className="hover:text-white">Inbox, Messages &amp; Receipts</Link></li>
              <li><Link href="/provider" className="hover:text-white">Provider &amp; Business Studio</Link></li>
              <li><Link href="/assistant" className="hover:text-white">Juba AI Assistant</Link></li>
              <li><Link href="/admin/login" className="font-semibold text-savanna-400 hover:text-savanna-100">Admin Portal Login</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-slate-800 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} JubaConnect Smart City Platform. Multi-city architecture for South Sudan.</p>
          <p>
            Listings marked <span className="font-semibold text-amber-400">DEMO</span> are sample records for local testing and not verified live businesses.
          </p>
        </div>
      </div>
    </footer>
  );
}
