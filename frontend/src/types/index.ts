export type RoleType =
  | 'RESIDENT'
  | 'VISITOR'
  | 'BUSINESS_OWNER'
  | 'SERVICE_PROVIDER'
  | 'GOVERNMENT_INSTITUTION'
  | 'ADMIN';

export type SupportedLanguage = 'en' | 'ar' | 'juba_ar';

export interface UserProfile {
  firstName: string;
  lastName: string;
  displayName?: string | null;
  avatarUrl?: string | null;
  neighbourhoodName?: string | null;
  nationality?: string | null;
  isVisitor?: boolean;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
}

export interface AuthUser {
  id: string;
  email: string;
  phone?: string | null;
  primaryRole: RoleType;
  roles: RoleType[];
  status: string;
  emailVerified: boolean;
  preferredLanguage: SupportedLanguage | string;
  createdAt: string;
  profile: UserProfile | null;
  counts?: {
    bookings: number;
    favorites: number;
    cityReports: number;
    notifications: number;
  };
}

export interface ServiceCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  icon: string;
  colorHex?: string | null;
  displayOrder: number;
  subcategories?: { id: string; name: string; slug: string }[];
  _count?: { services: number };
}

export interface Neighbourhood {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  isPopular: boolean;
}

export interface ServiceListing {
  id: string;
  title: string;
  slug: string;
  summary: string;
  description: string;
  priceAmount?: string | number | null;
  priceMaxAmount?: string | number | null;
  priceUnit?: string | null;
  currency: 'SSP' | 'USD';
  imageUrls: string[];
  tags: string[];
  isOpenNow: boolean;
  isBookable: boolean;
  isFeatured: boolean;
  isDemo: boolean;
  averageRating: number;
  reviewCount: number;
  viewCount: number;
  category: { name: string; slug: string; icon: string };
  business?: {
    name: string;
    slug: string;
    verificationStatus: string;
    phone?: string | null;
    isDemo: boolean;
  } | null;
  provider?: {
    profession: string;
    verificationStatus: string;
    user: { profile: { displayName?: string | null } | null };
  } | null;
  location?: {
    addressLine: string;
    landmark?: string | null;
    neighbourhood?: { name: string; slug: string } | null;
  } | null;
}

export interface BusinessSummary {
  id: string;
  name: string;
  slug: string;
  tagline?: string | null;
  description: string;
  verificationStatus: string;
  averageRating: number;
  reviewCount: number;
  isDemo: boolean;
  locations?: { neighbourhood?: { name: string; slug: string } | null }[];
  _count?: { services: number };
}

export interface CityEvent {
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

export interface PublicAnnouncement {
  id: string;
  title: string;
  body: string;
  category: string;
  isEmergency: boolean;
  isDemo: boolean;
  publishedAt: string;
  institution?: { name: string; isOfficiallyAuthorized: boolean } | null;
}

export interface EmergencyContact {
  id: string;
  serviceName: string;
  category: string;
  phoneNumber?: string | null;
  address?: string | null;
  description?: string | null;
  availabilityHours: string;
  verificationStatus: string;
  isDemo: boolean;
}

export interface HomepagePayload {
  city: { id: string; name: string; state: string; country: string } | null;
  categories: ServiceCategory[];
  neighbourhoods: Neighbourhood[];
  popularServices: ServiceListing[];
  featuredBusinesses: BusinessSummary[];
  restaurants: ServiceListing[];
  accommodations: ServiceListing[];
  transportServices: ServiceListing[];
  upcomingEvents: CityEvent[];
  announcements: PublicAnnouncement[];
  emergencyContacts: EmergencyContact[];
}
