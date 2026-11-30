'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Briefcase, MapPin, Building2, CheckCircle2, Send } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

interface JobItem {
  id: string;
  title: string;
  slug: string;
  description: string;
  requirements?: string | null;
  jobType: string;
  locationText: string;
  salaryMin?: string | number | null;
  salaryMax?: string | number | null;
  currency: 'SSP' | 'USD';
  isDemo: boolean;
  business: { name: string; slug: string };
}

interface ApplicationItem {
  id: string;
  status: string;
  createdAt: string;
  jobListing: { title: string; jobType: string; business: { name: string } };
}

export default function JobsPage() {
  const { user } = useAuth();
  const [jobs, setJobs] = useState<JobItem[]>([]);
  const [applications, setApplications] = useState<ApplicationItem[]>([]);
  const [jobType, setJobType] = useState('');
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [coverLetter, setCoverLetter] = useState('');
  const [cvUrl, setCvUrl] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    const qs = jobType ? `?jobType=${jobType}` : '';
    apiFetch<JobItem[]>(`/jobs${qs}`).then(setJobs).catch(() => setJobs([]));
  }, [jobType]);

  useEffect(() => {
    if (!user) return;
    apiFetch<ApplicationItem[]>('/jobs/applications/mine')
      .then(setApplications)
      .catch(() => {});
  }, [user]);

  const handleApply = async (e: React.FormEvent, jobId: string) => {
    e.preventDefault();
    setFeedback(null);
    try {
      const created = await apiFetch<ApplicationItem>(`/jobs/${jobId}/apply`, {
        method: 'POST',
        body: JSON.stringify({ coverLetter, cvFileUrl: cvUrl || undefined }),
      });
      setApplications((prev) => [created, ...prev]);
      setActiveJobId(null);
      setCoverLetter('');
      setCvUrl('');
      setFeedback('Job application submitted! Track its status below.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to submit application');
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Badge variant="nile">Module 11 • Jobs, Internships &amp; Freelance</Badge>
          <h1 className="mt-2 text-3xl font-extrabold text-slate-900">
            Jobs &amp; Recruitment in Juba
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Explore full-time roles, NGO careers, internships, and freelance opportunities across
            Juba.
          </p>
        </div>

        <select
          aria-label="Filter by job type"
          value={jobType}
          onChange={(e) => setJobType(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold"
        >
          <option value="">All Job Types</option>
          <option value="FULL_TIME">Full-Time</option>
          <option value="PART_TIME">Part-Time</option>
          <option value="INTERNSHIP">Internship</option>
          <option value="CONTRACT">Contract</option>
          <option value="FREELANCE">Freelance</option>
        </select>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-900">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" /> {feedback}
        </div>
      )}

      <div className="space-y-4">
        {jobs.map((job) => (
          <div key={job.id} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="nile">{job.jobType.replace('_', ' ')}</Badge>
                  {job.isDemo && <Badge variant="demo">Demo</Badge>}
                </div>
                <h2 className="mt-2 text-xl font-extrabold text-slate-900">{job.title}</h2>
                <p className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                    <Building2 className="h-3.5 w-3.5" /> {job.business.name}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" /> {job.locationText}
                  </span>
                  {job.salaryMin && (
                    <span className="font-bold text-nile-800">
                      {job.currency} {Number(job.salaryMin).toLocaleString()}
                      {job.salaryMax ? ` – ${Number(job.salaryMax).toLocaleString()}` : '+'}
                    </span>
                  )}
                </p>
                <p className="mt-3 text-sm text-slate-600">{job.description}</p>
                {job.requirements && (
                  <p className="mt-2 text-xs text-slate-500">
                    <strong>Requirements:</strong> {job.requirements}
                  </p>
                )}
              </div>

              <div className="shrink-0">
                {user ? (
                  <Button
                    size="sm"
                    variant={activeJobId === job.id ? 'outline' : 'primary'}
                    onClick={() => setActiveJobId(activeJobId === job.id ? null : job.id)}
                  >
                    <Briefcase className="h-4 w-4" />
                    {activeJobId === job.id ? 'Close Form' : 'Apply Now'}
                  </Button>
                ) : (
                  <Link href="/auth/login">
                    <Button size="sm" variant="outline">Sign In to Apply</Button>
                  </Link>
                )}
              </div>
            </div>

            {activeJobId === job.id && (
              <form
                onSubmit={(e) => handleApply(e, job.id)}
                className="mt-5 space-y-3 border-t border-slate-100 pt-4"
              >
                <textarea
                  required
                  rows={3}
                  value={coverLetter}
                  onChange={(e) => setCoverLetter(e.target.value)}
                  placeholder="Write a brief cover letter highlighting your skills and availability in Juba..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
                <input
                  value={cvUrl}
                  onChange={(e) => setCvUrl(e.target.value)}
                  placeholder="CV / Resume link or document reference (optional)"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
                <Button type="submit" size="sm">
                  <Send className="h-3.5 w-3.5" /> Submit Application
                </Button>
              </form>
            )}
          </div>
        ))}
      </div>

      {user && applications.length > 0 && (
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-extrabold text-slate-900">
            My Job Applications ({applications.length})
          </h2>
          <div className="mt-3 divide-y divide-slate-100">
            {applications.map((app) => (
              <div key={app.id} className="flex items-center justify-between py-3 text-xs">
                <div>
                  <p className="font-bold text-slate-900">{app.jobListing.title}</p>
                  <p className="text-slate-500">{app.jobListing.business.name}</p>
                </div>
                <Badge variant="savanna">{app.status}</Badge>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
