'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Landmark, MapPin, ShieldCheck, AlertTriangle, ExternalLink } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

interface InstitutionItem {
  id: string;
  name: string;
  slug: string;
  institutionType: string;
  description: string;
  verifiedAddress: string;
  contactPhone?: string | null;
  officialWebsite?: string | null;
  serviceRequirements?: string | null;
  applicationProcedure?: string | null;
  isOfficiallyAuthorized: boolean;
  isDemo: boolean;
}

export default function GovernmentDirectoryPage() {
  const [institutions, setInstitutions] = useState<InstitutionItem[]>([]);

  useEffect(() => {
    apiFetch<InstitutionItem[]>('/civic/institutions')
      .then(setInstitutions)
      .catch(() => setInstitutions([]));
  }, []);

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Badge variant="nile">Module 10 • Public &amp; Civic Services</Badge>
          <h1 className="mt-2 text-3xl font-extrabold text-slate-900">
            Government &amp; Public Services Directory
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Find public offices, service requirements, application guidance, and submit community
            city reports.
          </p>
        </div>
        <Link href="/dashboard">
          <Button size="sm">Submit a City Report</Button>
        </Link>
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <p>
          <strong>Official Authorization Policy:</strong> JubaConnect never represents any public
          institution as officially integrated unless formal authorization has been obtained and
          verified by platform administrators.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {institutions.map((inst) => (
          <div key={inst.id} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge variant="nile">{inst.institutionType}</Badge>
              {inst.isOfficiallyAuthorized ? (
                <Badge variant="success">
                  <ShieldCheck className="h-3.5 w-3.5" /> Officially Authorized
                </Badge>
              ) : (
                <Badge variant="demo">Informational / Unaffiliated</Badge>
              )}
            </div>

            <h2 className="mt-3 flex items-center gap-2 text-lg font-extrabold text-slate-900">
              <Landmark className="h-5 w-5 text-nile-700" /> {inst.name}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">{inst.description}</p>

            <div className="mt-4 space-y-2 rounded-2xl bg-slate-50 p-4 text-xs text-slate-700">
              <p className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-nile-700" />
                <span>{inst.verifiedAddress}</span>
              </p>
              {inst.serviceRequirements && (
                <p>
                  <strong>Requirements:</strong> {inst.serviceRequirements}
                </p>
              )}
              {inst.applicationProcedure && (
                <p>
                  <strong>Procedure:</strong> {inst.applicationProcedure}
                </p>
              )}
              {inst.officialWebsite && (
                <a
                  href={inst.officialWebsite}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-bold text-nile-700 hover:underline"
                >
                  Official Portal <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
