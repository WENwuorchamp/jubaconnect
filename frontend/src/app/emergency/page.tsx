'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ShieldAlert, Phone, MapPin, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { EmergencyContact, PublicAnnouncement } from '@/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

interface EmergencyPayload {
  contacts: EmergencyContact[];
  safetyAlerts: PublicAnnouncement[];
  verificationNotice: string;
}

export default function EmergencyPage() {
  const [data, setData] = useState<EmergencyPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<EmergencyPayload>('/civic/emergency')
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-emergency-100 bg-emergency-600 p-8 text-white shadow-lg">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold sm:text-3xl">
              Juba Emergency &amp; Public Safety Centre
            </h1>
            <p className="mt-1 text-sm text-red-100">
              Direct directory for police, ambulance, hospitals, fire response, and public safety
              incident reporting.
            </p>
          </div>
        </div>
      </div>

      {/* Verification Safety Policy Banner */}
      <div className="mt-6 flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <div>
          <p className="font-bold">Administrator Verification Policy</p>
          <p className="mt-1 text-xs leading-relaxed text-amber-900">
            {data?.verificationNotice ||
              'JubaConnect never fabricates emergency numbers. All live emergency hotlines must be verified and approved by authorized platform administrators before publication.'}
          </p>
        </div>
      </div>

      {/* Contacts Grid */}
      <div className="mt-8">
        <h2 className="text-xl font-extrabold text-slate-900">Emergency Services Directory</h2>
        {loading ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-36 animate-pulse rounded-2xl bg-slate-200" />
            ))}
          </div>
        ) : data && data.contacts.length > 0 ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {data.contacts.map((contact) => (
              <div
                key={contact.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="danger">{contact.category}</Badge>
                  {contact.verificationStatus === 'VERIFIED' ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Admin Verified
                    </span>
                  ) : (
                    <Badge variant="demo">Pending Admin Verification</Badge>
                  )}
                </div>
                <h3 className="mt-3 text-base font-bold text-slate-900">{contact.serviceName}</h3>
                {contact.description && (
                  <p className="mt-1 text-xs text-slate-600">{contact.description}</p>
                )}
                <div className="mt-4 space-y-1.5 text-xs text-slate-700">
                  <p className="flex items-center gap-2 font-semibold">
                    <Phone className="h-4 w-4 text-emergency-600" />
                    {contact.phoneNumber || 'Number pending official administrator verification'}
                  </p>
                  {contact.address && (
                    <p className="flex items-center gap-2 text-slate-500">
                      <MapPin className="h-4 w-4 text-slate-400" />
                      {contact.address}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-4 text-sm text-slate-600">
            No emergency entries are published yet. Seed the database or add verified numbers from
            the Admin Dashboard.
          </p>
        )}
      </div>

      {/* Report Incident CTA */}
      <div className="mt-10 flex flex-col items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Report a Road Hazard, Safety Concern, or City Outage
          </h3>
          <p className="mt-1 text-xs text-slate-600">
            Submit a tracked report directly from your resident dashboard.
          </p>
        </div>
        <Link href="/dashboard">
          <Button variant="primary">Open City Reporting</Button>
        </Link>
      </div>
    </div>
  );
}
