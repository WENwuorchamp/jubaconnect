'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Building2,
  Wrench,
  PlusCircle,
  MapPin,
  ShieldCheck,
  CheckCircle2,
  ExternalLink,
  Navigation,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';
import { Neighbourhood, ServiceCategory } from '@/types';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { ProviderStaffAndReviews } from '@/components/provider/ProviderStaffAndReviews';

interface WorkspaceBusiness {
  id: string;
  name: string;
  slug: string;
  tagline?: string | null;
  verificationStatus: string;
  locations: {
    id: string;
    addressLine: string;
    latitude?: number | null;
    longitude?: number | null;
    neighbourhood?: { name: string } | null;
  }[];
  services: {
    id: string;
    title: string;
    slug: string;
    priceAmount?: string | number | null;
    currency: string;
    isOpenNow: boolean;
    category: { name: string };
  }[];
}

interface WorkspaceProvider {
  id: string;
  profession: string;
  headline?: string | null;
  bio: string;
  yearsExperience: number;
  hourlyRate?: string | number | null;
  currency: 'SSP' | 'USD';
  serviceAreas: string[];
  isAvailableNow: boolean;
  verificationStatus: string;
  services: {
    id: string;
    title: string;
    slug: string;
    isOpenNow: boolean;
    category: { name: string };
  }[];
}

interface WorkspaceVerification {
  id: string;
  entityType: string;
  status: string;
  documentUrls: string[];
  reviewNotes?: string | null;
  createdAt: string;
  business?: { name: string } | null;
}

interface ProviderWorkspace {
  businesses: WorkspaceBusiness[];
  serviceProvider: WorkspaceProvider | null;
  verifications: WorkspaceVerification[];
}

export default function ProviderStudioPage() {
  const router = useRouter();
  const { user, loading } = useAuth();

  const [workspace, setWorkspace] = useState<ProviderWorkspace | null>(null);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [neighbourhoods, setNeighbourhoods] = useState<Neighbourhood[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Create Business Form
  const [bizName, setBizName] = useState('');
  const [bizTagline, setBizTagline] = useState('');
  const [bizDesc, setBizDesc] = useState('');
  const [bizPhone, setBizPhone] = useState('');
  const [bizAddress, setBizAddress] = useState('');
  const [bizNeighbourhoodId, setBizNeighbourhoodId] = useState('');
  const [bizLat, setBizLat] = useState('');
  const [bizLng, setBizLng] = useState('');

  // Create Service Form
  const [svcBusinessId, setSvcBusinessId] = useState('');
  const [svcCategoryId, setSvcCategoryId] = useState('');
  const [svcTitle, setSvcTitle] = useState('');
  const [svcSummary, setSvcSummary] = useState('');
  const [svcDesc, setSvcDesc] = useState('');
  const [svcPrice, setSvcPrice] = useState('');
  const [svcUnit, setSvcUnit] = useState('visit');
  const [svcCurrency, setSvcCurrency] = useState<'SSP' | 'USD'>('SSP');
  const [svcImageUrl, setSvcImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);

  // Add Marketplace Product Form
  const [prodCategories, setProdCategories] = useState<{ id: string; name: string }[]>([]);
  const [prodCatId, setProdCatId] = useState('');
  const [prodName, setProdName] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [prodPrice, setProdPrice] = useState('');
  const [prodStock, setProdStock] = useState('10');

  // Post Job Form
  const [jobTitle, setJobTitle] = useState('');
  const [jobDesc, setJobDesc] = useState('');
  const [jobType, setJobType] = useState('FULL_TIME');

  // Add Hotel / Apartment Property Form
  const [propTitle, setPropTitle] = useState('');
  const [propType, setPropType] = useState('HOTEL_ROOM');
  const [propUnit, setPropUnit] = useState('Standard Room');
  const [propPrice, setPropPrice] = useState('');
  const [propAddress, setPropAddress] = useState('');

  // Add Restaurant Menu Dish Form
  const [dishName, setDishName] = useState('');
  const [dishCat, setDishCat] = useState('Mains');
  const [dishPrice, setDishPrice] = useState('');

  // Register Driver & Vehicle Form
  const [drvLicense, setDrvLicense] = useState('');
  const [drvType, setDrvType] = useState('AIRPORT_TRANSFER');
  const [drvMake, setDrvMake] = useState('');
  const [drvModel, setDrvModel] = useState('');
  const [drvPlate, setDrvPlate] = useState('');

  // Verification Form
  const [verEntityType, setVerEntityType] = useState<'BUSINESS' | 'SERVICE_PROVIDER'>('BUSINESS');
  const [verBusinessId, setVerBusinessId] = useState('');
  const [verDocUrl, setVerDocUrl] = useState('');
  const [verNotes, setVerNotes] = useState('');

  // Independent Provider Profile Form
  const [provProfession, setProvProfession] = useState('');
  const [provHeadline, setProvHeadline] = useState('');
  const [provRate, setProvRate] = useState('');
  const [provAvailable, setProvAvailable] = useState(true);

  const loadWorkspace = async () => {
    try {
      const data = await apiFetch<ProviderWorkspace>('/providers/me/workspace');
      setWorkspace(data);
      if (data.businesses[0] && !svcBusinessId) {
        setSvcBusinessId(data.businesses[0].id);
        setVerBusinessId(data.businesses[0].id);
      }
      if (data.serviceProvider) {
        setProvProfession(data.serviceProvider.profession);
        setProvHeadline(data.serviceProvider.headline || '');
        setProvRate(data.serviceProvider.hourlyRate ? String(data.serviceProvider.hourlyRate) : '');
        setProvAvailable(data.serviceProvider.isAvailableNow);
        if (data.businesses.length === 0) {
          setVerEntityType('SERVICE_PROVIDER');
        }
      }
    } catch {
      setWorkspace(null);
    }
  };

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/auth/login');
      return;
    }
    if (!user) return;
    loadWorkspace();
    apiFetch<ServiceCategory[]>('/directory/categories').then((cats) => {
      setCategories(cats);
      if (cats[0]) setSvcCategoryId(cats[0].id);
    });
    apiFetch<Neighbourhood[]>('/directory/neighbourhoods').then(setNeighbourhoods);
    apiFetch<{ id: string; name: string }[]>('/marketplace/categories')
      .then((list) => {
        setProdCategories(list);
        if (list[0]) setProdCatId(list[0].id);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, loading]);

  const handleFileUpload = async (
    file: File | undefined,
    onSuccess: (url: string) => void
  ) => {
    if (!file) return;
    setUploading(true);
    setFeedback(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const uploaded = await apiFetch<{ url: string }>('/uploads', {
        method: 'POST',
        body: formData,
      });
      onSuccess(uploaded.url);
      setFeedback(`Uploaded "${file.name}" successfully!`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'File upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!svcBusinessId || !prodCatId) return;
    setFeedback(null);
    try {
      await apiFetch('/marketplace/products', {
        method: 'POST',
        body: JSON.stringify({
          businessId: svcBusinessId,
          productCategoryId: prodCatId,
          name: prodName,
          description: prodDesc,
          price: Number(prodPrice),
          currency: svcCurrency,
          quantityAvailable: Number(prodStock) || 10,
        }),
      });
      setProdName('');
      setProdDesc('');
      setProdPrice('');
      setFeedback('Real product published to Juba Marketplace!');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to publish product');
    }
  };

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!svcBusinessId) return;
    setFeedback(null);
    try {
      await apiFetch('/jobs', {
        method: 'POST',
        body: JSON.stringify({
          businessId: svcBusinessId,
          title: jobTitle,
          description: jobDesc,
          jobType,
          locationText: 'Juba, South Sudan',
        }),
      });
      setJobTitle('');
      setJobDesc('');
      setFeedback('Real job opening published to Juba Jobs Portal!');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to publish job');
    }
  };

  const handleCreateProperty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!svcBusinessId) return;
    setFeedback(null);
    try {
      await apiFetch('/providers/properties', {
        method: 'POST',
        body: JSON.stringify({
          businessId: svcBusinessId,
          title: propTitle,
          listingType: propType,
          description: `${propTitle} located at ${propAddress}, Juba.`,
          address: propAddress,
          unitName: propUnit,
          pricePerPeriod: Number(propPrice),
          periodUnit: propType === 'HOTEL_ROOM' ? 'night' : 'month',
          currency: 'USD',
        }),
      });
      setPropTitle('');
      setPropPrice('');
      setPropAddress('');
      setFeedback('Real accommodation listing published to /accommodation!');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to publish property');
    }
  };

  const handleCreateDish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!svcBusinessId) return;
    setFeedback(null);
    try {
      await apiFetch('/providers/restaurants/menu-item', {
        method: 'POST',
        body: JSON.stringify({
          businessId: svcBusinessId,
          dishName,
          dishCategory: dishCat,
          dishPrice: Number(dishPrice),
          currency: 'SSP',
        }),
      });
      setDishName('');
      setDishPrice('');
      setFeedback('Real menu dish published to /food!');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to publish dish');
    }
  };

  const handleRegisterDriver = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiFetch('/providers/driver-vehicle', {
        method: 'POST',
        body: JSON.stringify({
          licenseNumber: drvLicense,
          transportType: drvType,
          make: drvMake,
          model: drvModel,
          plateNumber: drvPlate,
        }),
      });
      setDrvPlate('');
      setFeedback('Real driver & vehicle published to /transport!');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to register vehicle');
    }
  };

  const fillCurrentGPS = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setBizLat(pos.coords.latitude.toFixed(6));
      setBizLng(pos.coords.longitude.toFixed(6));
    });
  };

  const handleCreateBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      const payload: Record<string, unknown> = {
        name: bizName,
        tagline: bizTagline || undefined,
        description: bizDesc,
        phone: bizPhone || undefined,
        addressLine: bizAddress,
        neighbourhoodId: bizNeighbourhoodId || undefined,
      };
      if (bizLat && bizLng) {
        payload.latitude = Number(bizLat);
        payload.longitude = Number(bizLng);
      }
      await apiFetch('/providers/businesses', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setBizName('');
      setBizTagline('');
      setBizDesc('');
      setBizPhone('');
      setBizAddress('');
      setBizLat('');
      setBizLng('');
      setFeedback('Business created and added to your workspace!');
      await loadWorkspace();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Could not create business');
    }
  };

  const handleCreateService = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiFetch('/providers/services', {
        method: 'POST',
        body: JSON.stringify({
          categoryId: svcCategoryId,
          businessId: svcBusinessId || undefined,
          title: svcTitle,
          summary: svcSummary,
          description: svcDesc,
          priceAmount: svcPrice ? Number(svcPrice) : undefined,
          priceUnit: svcUnit,
          currency: svcCurrency,
          imageUrls: svcImageUrl ? [svcImageUrl] : [],
        }),
      });
      setSvcTitle('');
      setSvcSummary('');
      setSvcDesc('');
      setSvcPrice('');
      setSvcImageUrl('');
      setFeedback('Service listing published to the live JubaConnect directory!');
      await loadWorkspace();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Could not publish service');
    }
  };

  const handleUpdateProviderProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiFetch('/providers/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          profession: provProfession,
          headline: provHeadline,
          hourlyRate: provRate ? Number(provRate) : undefined,
          isAvailableNow: provAvailable,
        }),
      });
      setFeedback('Independent service provider profile updated.');
      await loadWorkspace();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Could not update profile');
    }
  };

  const handleSubmitVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiFetch('/providers/verifications', {
        method: 'POST',
        body: JSON.stringify({
          entityType: verEntityType,
          businessId: verEntityType === 'BUSINESS' ? verBusinessId : undefined,
          documentUrls: [verDocUrl],
          notes: verNotes || undefined,
        }),
      });
      setVerDocUrl('');
      setVerNotes('');
      setFeedback('Verification request submitted to JubaConnect administrators for review.');
      await loadWorkspace();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to submit verification');
    }
  };

  if (loading || !user) {
    return <div className="p-12 text-center text-sm text-slate-500">Loading Provider Studio...</div>;
  }

  const canManage = ['BUSINESS_OWNER', 'SERVICE_PROVIDER', 'ADMIN'].includes(user.primaryRole);
  if (!canManage) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="text-2xl font-extrabold text-slate-900">Provider &amp; Business Studio</h1>
        <p className="mt-2 text-sm text-slate-600">
          This workspace is reserved for Business Owners, Independent Service Providers, and
          Administrators. Register a Business or Provider account to list services and pin locations
          on the Juba City Map.
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <Link href="/auth/register?role=BUSINESS_OWNER">
            <Button>Register as Business Owner</Button>
          </Link>
          <Link href="/auth/register?role=SERVICE_PROVIDER">
            <Button variant="outline">Register as Provider</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge variant="nile">Phase 2 • Provider &amp; Business Studio</Badge>
          <h1 className="mt-2 text-3xl font-extrabold text-slate-900">
            Manage Your Juba Presence
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Create business profiles, pin exact GPS coordinates on the Juba City Map, publish
            service listings, and submit verification documents.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/map">
            <Button variant="outline" size="sm">
              <MapPin className="h-4 w-4" /> View Live City Map
            </Button>
          </Link>
          <Link href="/dashboard">
            <Button variant="ghost" size="sm">Back to Dashboard</Button>
          </Link>
        </div>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-900">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Existing Businesses List */}
      {workspace && workspace.businesses.length > 0 && (
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
            <Building2 className="h-5 w-5 text-nile-700" /> Your Businesses ({workspace.businesses.length})
          </h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {workspace.businesses.map((biz) => (
              <div key={biz.id} className="rounded-2xl border border-slate-200 p-4">
                <div className="flex items-center justify-between gap-2">
                  <Link
                    href={`/businesses/${biz.slug}`}
                    className="inline-flex items-center gap-1 text-base font-bold text-slate-900 hover:text-nile-700"
                  >
                    {biz.name} <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                  <Badge
                    variant={
                      biz.verificationStatus === 'VERIFIED'
                        ? 'success'
                        : biz.verificationStatus === 'PENDING'
                        ? 'savanna'
                        : 'default'
                    }
                  >
                    {biz.verificationStatus}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {biz.locations[0]?.addressLine || 'No location yet'}{' '}
                  {biz.locations[0]?.latitude ? '• Pinned on Map' : '• Not pinned on Map yet'}
                </p>
                <p className="mt-2 text-xs font-semibold text-nile-700">
                  {biz.services.length} published service(s)
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Forms Grid */}
      <div className="grid gap-8 lg:grid-cols-2">
        {/* Create Business + Map Pin */}
        {(user.primaryRole === 'BUSINESS_OWNER' || user.primaryRole === 'ADMIN') && (
          <form
            onSubmit={handleCreateBusiness}
            className="space-y-3 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
              <Building2 className="h-5 w-5 text-nile-700" /> Add Business &amp; Map Location
            </h2>
            <input
              required
              value={bizName}
              onChange={(e) => setBizName(e.target.value)}
              placeholder="Business Name"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              value={bizTagline}
              onChange={(e) => setBizTagline(e.target.value)}
              placeholder="Short tagline (optional)"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <textarea
              required
              rows={2}
              value={bizDesc}
              onChange={(e) => setBizDesc(e.target.value)}
              placeholder="Describe your business, services, and operating hours..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                value={bizPhone}
                onChange={(e) => setBizPhone(e.target.value)}
                placeholder="Phone (+211...)"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <select
                value={bizNeighbourhoodId}
                onChange={(e) => setBizNeighbourhoodId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">Select Juba Neighbourhood</option>
                {neighbourhoods.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.name}
                  </option>
                ))}
              </select>
            </div>
            <input
              required
              value={bizAddress}
              onChange={(e) => setBizAddress(e.target.value)}
              placeholder="Verified street address / landmark"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="rounded-xl bg-slate-50 p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">
                  Optional Verified GPS Pin (for Juba Map)
                </span>
                <button
                  type="button"
                  onClick={fillCurrentGPS}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-nile-700 hover:underline"
                >
                  <Navigation className="h-3.5 w-3.5" /> Use Current GPS
                </button>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <input
                  value={bizLat}
                  onChange={(e) => setBizLat(e.target.value)}
                  placeholder="Latitude (e.g. 4.8594)"
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  value={bizLng}
                  onChange={(e) => setBizLng(e.target.value)}
                  placeholder="Longitude (e.g. 31.5713)"
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>
            <Button type="submit">Create Business Profile</Button>
          </form>
        )}

        {/* Independent Provider Settings */}
        {workspace?.serviceProvider && (
          <form
            onSubmit={handleUpdateProviderProfile}
            className="space-y-3 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
              <Wrench className="h-5 w-5 text-savanna-600" /> Independent Provider Profile
            </h2>
            <input
              required
              value={provProfession}
              onChange={(e) => setProvProfession(e.target.value)}
              placeholder="Profession (e.g., Electrician, Plumber)"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              value={provHeadline}
              onChange={(e) => setProvHeadline(e.target.value)}
              placeholder="Headline (e.g., Same-day home electrical repairs in Munuki)"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              value={provRate}
              onChange={(e) => setProvRate(e.target.value)}
              placeholder="Standard Hourly / Callout Rate"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-800">
              <input
                type="checkbox"
                checked={provAvailable}
                onChange={(e) => setProvAvailable(e.target.checked)}
                className="rounded border-slate-300 text-nile-700"
              />
              Available for Service Requests Today
            </label>
            <Button type="submit">Save Provider Settings</Button>
          </form>
        )}

        {/* Publish Service Listing */}
        <form
          onSubmit={handleCreateService}
          className="space-y-3 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
            <PlusCircle className="h-5 w-5 text-nile-700" /> Publish a Service Listing
          </h2>
          {workspace && workspace.businesses.length > 0 && (
            <select
              value={svcBusinessId}
              onChange={(e) => setSvcBusinessId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">Link to Business (or leave blank for Independent Provider)</option>
              {workspace.businesses.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          )}
          <select
            required
            value={svcCategoryId}
            onChange={(e) => setSvcCategoryId(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            required
            value={svcTitle}
            onChange={(e) => setSvcTitle(e.target.value)}
            placeholder="Service Title (e.g., Airport Pickup Sedan)"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            required
            value={svcSummary}
            onChange={(e) => setSvcSummary(e.target.value)}
            placeholder="One-line summary"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <textarea
            required
            rows={2}
            value={svcDesc}
            onChange={(e) => setSvcDesc(e.target.value)}
            placeholder="Full service description, inclusions, and coverage..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-3 gap-2">
            <input
              type="number"
              value={svcPrice}
              onChange={(e) => setSvcPrice(e.target.value)}
              placeholder="Price"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={svcCurrency}
              onChange={(e) => setSvcCurrency(e.target.value as 'SSP' | 'USD')}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="SSP">SSP</option>
              <option value="USD">USD</option>
            </select>
            <input
              value={svcUnit}
              onChange={(e) => setSvcUnit(e.target.value)}
              placeholder="Unit (night/trip)"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="rounded-xl bg-slate-50 p-3 text-xs">
            <label className="block font-bold text-slate-700">
              Upload Service Photo (JPG / PNG / WebP, max 5MB)
            </label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={uploading}
              onChange={(e) => handleFileUpload(e.target.files?.[0], setSvcImageUrl)}
              className="mt-1.5 block w-full text-xs"
            />
            {svcImageUrl && (
              <p className="mt-1 truncate font-semibold text-emerald-700">
                Photo attached: {svcImageUrl}
              </p>
            )}
          </div>
          <Button type="submit" disabled={uploading}>Publish Real Service Listing</Button>
        </form>

        {/* Verification Document Submission */}
        <form
          onSubmit={handleSubmitVerification}
          className="space-y-3 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
            <ShieldCheck className="h-5 w-5 text-emerald-600" /> Request Official Verification
          </h2>
          <p className="text-xs text-slate-600">
            Submit business registration certificates or technician ID/qualification links for
            JubaConnect administrator verification.
          </p>
          <select
            value={verEntityType}
            onChange={(e) => setVerEntityType(e.target.value as 'BUSINESS' | 'SERVICE_PROVIDER')}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="BUSINESS">Business Verification</option>
            <option value="SERVICE_PROVIDER">Independent Service Provider Verification</option>
          </select>
          {verEntityType === 'BUSINESS' && workspace && (
            <select
              required
              value={verBusinessId}
              onChange={(e) => setVerBusinessId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">Select Business to Verify</option>
              {workspace.businesses.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.verificationStatus})
                </option>
              ))}
            </select>
          )}
          <div className="rounded-xl bg-slate-50 p-3 text-xs">
            <label className="block font-bold text-slate-700">
              Upload Certificate / ID File (PDF / JPG / PNG)
            </label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              disabled={uploading}
              onChange={(e) => handleFileUpload(e.target.files?.[0], setVerDocUrl)}
              className="mt-1.5 block w-full text-xs"
            />
          </div>
          <input
            required
            value={verDocUrl}
            onChange={(e) => setVerDocUrl(e.target.value)}
            placeholder="Uploaded Document URL or Certificate Reference"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <textarea
            rows={2}
            value={verNotes}
            onChange={(e) => setVerNotes(e.target.value)}
            placeholder="Optional notes for reviewers..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <Button type="submit" variant="secondary">
            Submit for Verification
          </Button>

          {workspace && workspace.verifications.length > 0 && (
            <div className="border-t border-slate-100 pt-3">
              <p className="text-xs font-bold text-slate-500">Submitted Requests</p>
              <ul className="mt-2 space-y-1.5 text-xs">
                {workspace.verifications.map((v) => (
                  <li key={v.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                    <span>
                      {v.entityType} {v.business ? `• ${v.business.name}` : ''}
                    </span>
                    <Badge variant={v.status === 'VERIFIED' ? 'success' : 'savanna'}>
                      {v.status}
                    </Badge>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </form>

        {/* Publish Real Marketplace Product */}
        {workspace && workspace.businesses.length > 0 && (
          <form
            onSubmit={handleCreateProduct}
            className="space-y-3 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <h2 className="text-lg font-extrabold text-slate-900">
              Add Real Product to Juba Marketplace
            </h2>
            <select
              required
              value={prodCatId}
              onChange={(e) => setProdCatId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {prodCategories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <input
              required
              value={prodName}
              onChange={(e) => setProdName(e.target.value)}
              placeholder="Product Name"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <textarea
              required
              rows={2}
              value={prodDesc}
              onChange={(e) => setProdDesc(e.target.value)}
              placeholder="Product specifications and pickup/delivery info..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                type="number"
                value={prodPrice}
                onChange={(e) => setProdPrice(e.target.value)}
                placeholder="Price"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                type="number"
                value={prodStock}
                onChange={(e) => setProdStock(e.target.value)}
                placeholder="Stock Quantity"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <Button type="submit" size="sm">Publish Product</Button>
          </form>
        )}

        {/* Post Real Job Opening */}
        {workspace && workspace.businesses.length > 0 && (
          <form
            onSubmit={handleCreateJob}
            className="space-y-3 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <h2 className="text-lg font-extrabold text-slate-900">
              Post a Real Job Opening in Juba
            </h2>
            <input
              required
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="Job Title (e.g., Front Desk Receptionist)"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={jobType}
              onChange={(e) => setJobType(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="FULL_TIME">Full-Time</option>
              <option value="PART_TIME">Part-Time</option>
              <option value="INTERNSHIP">Internship</option>
              <option value="CONTRACT">Contract</option>
              <option value="FREELANCE">Freelance</option>
            </select>
            <textarea
              required
              rows={2}
              value={jobDesc}
              onChange={(e) => setJobDesc(e.target.value)}
              placeholder="Role responsibilities and applicant requirements..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <Button type="submit" size="sm">Publish Job</Button>
          </form>
        )}

        {/* List Real Hotel / Apartment / Office */}
        {workspace && workspace.businesses.length > 0 && (
          <form
            onSubmit={handleCreateProperty}
            className="space-y-3 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <h2 className="text-lg font-extrabold text-slate-900">
              List Real Hotel / Apartment (/accommodation)
            </h2>
            <input
              required
              value={propTitle}
              onChange={(e) => setPropTitle(e.target.value)}
              placeholder="Property Name (e.g., Nile Plaza Hotel)"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={propType}
                onChange={(e) => setPropType(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="HOTEL_ROOM">Hotel Room</option>
                <option value="APARTMENT_RENT">Apartment Rental</option>
                <option value="HOUSE_RENT">House Rental</option>
                <option value="OFFICE_RENT">Office Space</option>
              </select>
              <input
                required
                value={propUnit}
                onChange={(e) => setPropUnit(e.target.value)}
                placeholder="Room / Unit Name"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                value={propAddress}
                onChange={(e) => setPropAddress(e.target.value)}
                placeholder="Juba Street / Area"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                type="number"
                value={propPrice}
                onChange={(e) => setPropPrice(e.target.value)}
                placeholder="Price (USD)"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <Button type="submit" size="sm">Publish Property</Button>
          </form>
        )}

        {/* Add Real Restaurant Menu Dish */}
        {workspace && workspace.businesses.length > 0 && (
          <form
            onSubmit={handleCreateDish}
            className="space-y-3 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <h2 className="text-lg font-extrabold text-slate-900">
              Add Real Restaurant Dish (/food)
            </h2>
            <input
              required
              value={dishName}
              onChange={(e) => setDishName(e.target.value)}
              placeholder="Dish Name (e.g., Grilled Tilapia & Kisra)"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                value={dishCat}
                onChange={(e) => setDishCat(e.target.value)}
                placeholder="Menu Section (Mains/Drinks)"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                type="number"
                value={dishPrice}
                onChange={(e) => setDishPrice(e.target.value)}
                placeholder="Price (SSP)"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <Button type="submit" size="sm">Publish Dish</Button>
          </form>
        )}

        {/* Register Real Driver & Vehicle */}
        <form
          onSubmit={handleRegisterDriver}
          className="space-y-3 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <h2 className="text-lg font-extrabold text-slate-900">
            Register Real Driver &amp; Vehicle (/transport)
          </h2>
          <div className="grid grid-cols-2 gap-2">
            <input
              required
              value={drvLicense}
              onChange={(e) => setDrvLicense(e.target.value)}
              placeholder="Driver License #"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={drvType}
              onChange={(e) => setDrvType(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="AIRPORT_TRANSFER">Airport Transfer</option>
              <option value="TAXI">City Taxi</option>
              <option value="CAR_RENTAL">Car Rental</option>
              <option value="MOTORCYCLE">Motorcycle</option>
              <option value="TOWING">Vehicle Towing</option>
            </select>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <input
              required
              value={drvMake}
              onChange={(e) => setDrvMake(e.target.value)}
              placeholder="Make (Toyota)"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              required
              value={drvModel}
              onChange={(e) => setDrvModel(e.target.value)}
              placeholder="Model (Prado)"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              required
              value={drvPlate}
              onChange={(e) => setDrvPlate(e.target.value)}
              placeholder="Plate Number"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <Button type="submit" size="sm">Register Vehicle</Button>
        </form>
      </div>

      {/* Business Sales Analytics, Staff Accounts & Review Replies */}
      <ProviderStaffAndReviews
        businesses={(workspace?.businesses || []).map((b) => ({ id: b.id, name: b.name }))}
      />
    </div>
  );
}
