import {
  PrismaClient,
  RoleType,
  VerificationStatus,
  CurrencyCode,
  PropertyListingType,
  TransportType,
  JobType,
} from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const JUBA_NEIGHBOURHOODS = [
  { name: 'Juba Town', slug: 'juba-town', isPopular: true, description: 'Central commercial and administrative hub of Juba.' },
  { name: 'Hai Cinema', slug: 'hai-cinema', isPopular: true, description: 'Well-known residential, hospitality, and business district.' },
  { name: 'Munuki', slug: 'munuki', isPopular: true, description: 'Major residential and commercial neighbourhood.' },
  { name: 'Konyo Konyo', slug: 'konyo-konyo', isPopular: true, description: 'Primary market, trade, and transport transit hub.' },
  { name: 'Hai Malakal', slug: 'hai-malakal', isPopular: true, description: 'Residential and diplomatic district near central Juba.' },
  { name: 'Tongpiny', slug: 'tongpiny', isPopular: true, description: 'Residential area close to Juba International Airport.' },
  { name: 'Juba Airport Area', slug: 'juba-airport-area', isPopular: true, description: 'Airport corridor for transfers, hotels, and travel services.' },
  { name: 'Jebel', slug: 'jebel', isPopular: false, description: 'Busy western market and residential area.' },
  { name: 'Gudele', slug: 'gudele', isPopular: false, description: 'Growing residential community in western Juba.' },
  { name: 'Custom', slug: 'custom', isPopular: true, description: 'Major retail, university, and commercial corridor.' },
  { name: 'Nyakuron', slug: 'nyakuron', isPopular: false, description: 'Cultural and residential neighbourhood.' },
  { name: 'Atlabara', slug: 'atlabara', isPopular: false, description: 'Central residential and student neighbourhood.' },
];

const TWENTY_FIVE_CATEGORIES = [
  { order: 1, name: 'Accommodation and Housing', slug: 'accommodation-housing', icon: 'Building2', description: 'Hotels, guesthouses, serviced apartments, house rentals, and real estate.', subs: ['Hotels', 'Apartments', 'Guesthouses', 'House Rentals', 'Office Space'] },
  { order: 2, name: 'Transportation and Mobility', slug: 'transportation-mobility', icon: 'Car', description: 'Airport transfers, taxis, private drivers, car rentals, boda-boda, and intercity travel.', subs: ['Airport Transfers', 'City Taxis', 'Car Rentals', 'Motorcycle Transport', 'Intercity Travel'] },
  { order: 3, name: 'Healthcare and Medical Services', slug: 'healthcare-medical', icon: 'HeartPulse', description: 'Hospitals, clinics, pharmacies, diagnostic laboratories, and dental care.', subs: ['Hospitals', 'Clinics', 'Pharmacies', 'Diagnostic Labs', 'Ambulance Info'] },
  { order: 4, name: 'Restaurants and Food Delivery', slug: 'restaurants-food-delivery', icon: 'UtensilsCrossed', description: 'South Sudanese local cuisine, international dining, cafes, and delivery.', subs: ['Local Cuisine', 'International Dining', 'Cafes & Bakeries', 'Fast Food', 'Catering'] },
  { order: 5, name: 'Shopping and Retail', slug: 'shopping-retail', icon: 'ShoppingBag', description: 'Supermarkets, electronics, clothing, furniture, and household goods.', subs: ['Supermarkets', 'Electronics', 'Clothing & Fashion', 'Home & Furniture'] },
  { order: 6, name: 'Government and Public Services', slug: 'government-public-services', icon: 'Landmark', description: 'Ministries, municipal offices, immigration, passports, and business registration info.', subs: ['Municipal Services', 'Immigration & Passports', 'Business Registration', 'Tax & Permits'] },
  { order: 7, name: 'Education and Training', slug: 'education-training', icon: 'GraduationCap', description: 'Schools, universities, vocational institutes, language classes, and tutoring.', subs: ['Universities', 'Schools', 'Vocational Training', 'Private Tutors'] },
  { order: 8, name: 'Professional and Domestic Services', slug: 'professional-domestic-services', icon: 'Wrench', description: 'Plumbers, electricians, cleaners, carpenters, painters, and home repair technicians.', subs: ['Plumbers', 'Electricians', 'Home Cleaning', 'Carpentry & Painting', 'AC & Solar Repair'] },
  { order: 9, name: 'Banking and Financial Services', slug: 'banking-financial-services', icon: 'Banknote', description: 'Commercial banks, ATMs, forex bureaus, mobile money agents, and insurance.', subs: ['Banks & ATMs', 'Forex Bureaus', 'Mobile Money Agents', 'Insurance'] },
  { order: 10, name: 'Tourism and Travel', slug: 'tourism-travel', icon: 'Compass', description: 'Tour guides, travel agencies, Nile excursions, and visitor planning.', subs: ['Tour Guides', 'Travel Agencies', 'Cultural Sites', 'Nile Excursions'] },
  { order: 11, name: 'Entertainment and Nightlife', slug: 'entertainment-nightlife', icon: 'Music', description: 'Live music, lounges, cultural centres, and riverside recreation.', subs: ['Riverside Lounges', 'Live Music', 'Cultural Centres'] },
  { order: 12, name: 'Events and Venue Booking', slug: 'events-venue-booking', icon: 'CalendarDays', description: 'Conference halls, wedding venues, community events, and ticketed concerts.', subs: ['Conference Halls', 'Event Organizers', 'Ticketed Events'] },
  { order: 13, name: 'Jobs and Employment', slug: 'jobs-employment', icon: 'Briefcase', description: 'Full-time careers, NGO roles, internships, and freelance opportunities in Juba.', subs: ['Full-Time Jobs', 'Internships', 'Freelance Gigs'] },
  { order: 14, name: 'Business and Investment Opportunities', slug: 'business-investment', icon: 'TrendingUp', description: 'Trade directories, investment advisory, coworking spaces, and B2B suppliers.', subs: ['Coworking Spaces', 'Consulting', 'Trade & Logistics'] },
  { order: 15, name: 'Telecommunications and Technology', slug: 'telecom-technology', icon: 'Wifi', description: 'SIM cards, internet service providers, IT support, and computer accessories.', subs: ['Internet Providers', 'Mobile & SIM Centres', 'IT & Computer Repair'] },
  { order: 16, name: 'Security and Emergency Services', slug: 'security-emergency', icon: 'ShieldAlert', description: 'Police stations, fire services, private security, and verified emergency directories.', subs: ['Emergency Contacts', 'Police Stations', 'Private Security'] },
  { order: 17, name: 'Utilities and Infrastructure', slug: 'utilities-infrastructure', icon: 'Zap', description: 'Electricity providers, solar installations, water tankers, and waste management.', subs: ['Solar & Power', 'Water Delivery', 'Waste Collection'] },
  { order: 18, name: 'Religious and Community Services', slug: 'religious-community', icon: 'Users', description: 'Churches, mosques, community associations, and youth centres.', subs: ['Places of Worship', 'Community Centres', 'Youth Groups'] },
  { order: 19, name: 'Legal and Administrative Services', slug: 'legal-administrative', icon: 'Scale', description: 'Law firms, notaries, translation, and corporate compliance advisors.', subs: ['Lawyers & Advocates', 'Notary Services', 'Translation'] },
  { order: 20, name: 'Sports and Fitness', slug: 'sports-fitness', icon: 'Dumbbell', description: 'Gyms, football pitches, swimming pools, and fitness coaches.', subs: ['Gyms', 'Sports Venues', 'Personal Trainers'] },
  { order: 21, name: 'Personal Care and Lifestyle', slug: 'personal-care-lifestyle', icon: 'Sparkles', description: 'Salons, barbershops, spas, tailoring, and laundry services.', subs: ['Salons & Barbers', 'Laundry & Dry Cleaning', 'Tailoring'] },
  { order: 22, name: 'Construction and Real Estate', slug: 'construction-real-estate', icon: 'Hammer', description: 'Contractors, building materials, surveyors, architects, and property agents.', subs: ['Building Materials', 'Contractors', 'Real Estate Agents'] },
  { order: 23, name: 'Vehicle Services', slug: 'vehicle-services', icon: 'CarFront', description: 'Auto mechanics, spare parts, fuel stations, tyre repair, and vehicle towing.', subs: ['Auto Mechanics', 'Fuel Stations', 'Spare Parts', 'Towing'] },
  { order: 24, name: 'Agricultural and Wholesale Services', slug: 'agricultural-wholesale', icon: 'Wheat', description: 'Fresh produce markets, farm inputs, grain wholesalers, and livestock supplies.', subs: ['Wholesale Markets', 'Agri-Inputs', 'Fresh Produce'] },
  { order: 25, name: 'NGOs and Humanitarian Organizations', slug: 'ngos-humanitarian', icon: 'HandHeart', description: 'Humanitarian agencies, community programs, and public aid directories.', subs: ['International NGOs', 'Local CBOs', 'Humanitarian Aid'] },
];

async function main() {
  console.log('🌱 Seeding JubaConnect PostgreSQL database...');

  // 1. Seed Primary City (Juba, South Sudan)
  const juba = await prisma.city.upsert({
    where: { slug: 'juba' },
    update: {},
    create: {
      name: 'Juba',
      slug: 'juba',
      state: 'Central Equatoria',
      country: 'South Sudan',
      timezone: 'Africa/Juba',
      isActive: true,
    },
  });

  // 2. Seed Juba Neighbourhoods
  const neighbourhoodMap = new Map<string, string>();
  for (const area of JUBA_NEIGHBOURHOODS) {
    const record = await prisma.neighbourhood.upsert({
      where: { cityId_slug: { cityId: juba.id, slug: area.slug } },
      update: { isPopular: area.isPopular, description: area.description },
      create: {
        cityId: juba.id,
        name: area.name,
        slug: area.slug,
        description: area.description,
        isPopular: area.isPopular,
      },
    });
    neighbourhoodMap.set(area.slug, record.id);
  }

  // 3. Seed All 25 Service Categories & Subcategories
  const categoryMap = new Map<string, string>();
  for (const cat of TWENTY_FIVE_CATEGORIES) {
    const createdCat = await prisma.serviceCategory.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        description: cat.description,
        icon: cat.icon,
        displayOrder: cat.order,
      },
      create: {
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        icon: cat.icon,
        displayOrder: cat.order,
      },
    });
    categoryMap.set(cat.slug, createdCat.id);

    for (let i = 0; i < cat.subs.length; i++) {
      const subName = cat.subs[i];
      const subSlug = subName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      await prisma.serviceSubcategory.upsert({
        where: { categoryId_slug: { categoryId: createdCat.id, slug: subSlug } },
        update: { name: subName, displayOrder: i + 1 },
        create: {
          categoryId: createdCat.id,
          name: subName,
          slug: subSlug,
          displayOrder: i + 1,
        },
      });
    }
  }

  // 4. Seed Demo Users for Every Role (Password: JubaConnect123!)
  const demoPasswordHash = await bcrypt.hash('JubaConnect123!', 12);

  const demoUsers = [
    {
      email: 'admin@demo.jubaconnect.local',
      role: RoleType.ADMIN,
      firstName: 'Platform',
      lastName: 'Administrator',
      neighbourhood: 'Juba Town',
    },
    {
      email: 'resident@demo.jubaconnect.local',
      role: RoleType.RESIDENT,
      firstName: 'Achol',
      lastName: 'Deng',
      neighbourhood: 'Munuki',
    },
    {
      email: 'visitor@demo.jubaconnect.local',
      role: RoleType.VISITOR,
      firstName: 'Samuel',
      lastName: 'Ochieng',
      neighbourhood: 'Hai Cinema',
      nationality: 'Kenya',
    },
    {
      email: 'business@demo.jubaconnect.local',
      role: RoleType.BUSINESS_OWNER,
      firstName: 'Ladu',
      lastName: 'Wani',
      neighbourhood: 'Hai Cinema',
    },
    {
      email: 'provider@demo.jubaconnect.local',
      role: RoleType.SERVICE_PROVIDER,
      firstName: 'James',
      lastName: 'Kiden',
      neighbourhood: 'Custom',
    },
    {
      email: 'institution@demo.jubaconnect.local',
      role: RoleType.GOVERNMENT_INSTITUTION,
      firstName: 'Civic',
      lastName: 'Information Desk',
      neighbourhood: 'Juba Town',
    },
  ];

  const userMap = new Map<string, string>();
  for (const u of demoUsers) {
    const record = await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: {
        email: u.email,
        passwordHash: demoPasswordHash,
        primaryRole: u.role,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        roles: { create: [{ role: u.role }] },
        profile: {
          create: {
            firstName: u.firstName,
            lastName: u.lastName,
            displayName: `${u.firstName} ${u.lastName}`,
            neighbourhoodName: u.neighbourhood,
            nationality: u.nationality,
            isVisitor: u.role === RoleType.VISITOR,
          },
        },
      },
    });
    userMap.set(u.role, record.id);
  }

  const businessOwnerId = userMap.get(RoleType.BUSINESS_OWNER)!;
  const providerUserId = userMap.get(RoleType.SERVICE_PROVIDER)!;

  // 5. Seed Demo Independent Service Provider
  const demoProvider = await prisma.serviceProvider.upsert({
    where: { userId: providerUserId },
    update: {},
    create: {
      userId: providerUserId,
      profession: 'Licensed Plumber & Solar Technician [DEMO]',
      headline: 'Same-day plumbing & solar inverter maintenance across Juba',
      bio: 'Demonstration independent provider profile for JubaConnect testing.',
      yearsExperience: 6,
      hourlyRate: 15000,
      currency: CurrencyCode.SSP,
      serviceAreas: ['Munuki', 'Hai Cinema', 'Custom', 'Juba Town'],
      verificationStatus: VerificationStatus.VERIFIED,
      isAvailableNow: true,
      averageRating: 4.8,
      reviewCount: 14,
      isDemo: true,
    },
  });

  // 6. Seed Clearly Marked [DEMO] Businesses & Service Listings
  const demoBusinesses = [
    {
      slug: 'demo-white-nile-suites',
      name: '[DEMO] White Nile Riverside Suites',
      tagline: 'Sample accommodation listing for visitor testing',
      description: 'Demonstration hotel and serviced apartment listing in Hai Cinema with Wi-Fi, airport shuttle, and conference rooms.',
      neighbourhoodSlug: 'hai-cinema',
      addressLine: 'Sample Street, Hai Cinema (Demo Address)',
      categorySlug: 'accommodation-housing',
      serviceTitle: '[DEMO] Executive River-View Suite',
      serviceSlug: 'demo-executive-river-view-suite',
      summary: 'Air-conditioned suite with breakfast, Wi-Fi, and 24/7 backup power.',
      priceAmount: 95,
      currency: CurrencyCode.USD,
      priceUnit: 'night',
      rating: 4.7,
      reviews: 28,
    },
    {
      slug: 'demo-juba-airport-express',
      name: '[DEMO] Juba Airport Express Transfers',
      tagline: 'Sample airport transfer and city taxi fleet',
      description: 'Demonstration airport pickup and private driver service operating between Juba International Airport and city hotels.',
      neighbourhoodSlug: 'juba-airport-area',
      addressLine: 'Juba Airport Corridor (Demo Dispatch)',
      categorySlug: 'transportation-mobility',
      serviceTitle: '[DEMO] Juba International Airport Private Transfer',
      serviceSlug: 'demo-juba-airport-private-transfer',
      summary: 'Pre-booked air-conditioned sedan transfer from Juba Airport to any Juba neighbourhood.',
      priceAmount: 25,
      currency: CurrencyCode.USD,
      priceUnit: 'trip',
      rating: 4.9,
      reviews: 41,
    },
    {
      slug: 'demo-equatoria-care-clinic',
      name: '[DEMO] Equatoria Medical & Diagnostic Centre',
      tagline: 'Sample healthcare & pharmacy directory listing',
      description: 'Demonstration outpatient clinic, pharmacy, and lab directory entry. Not a real medical provider.',
      neighbourhoodSlug: 'juba-town',
      addressLine: 'Central Juba Town (Demo Location)',
      categorySlug: 'healthcare-medical',
      serviceTitle: '[DEMO] General Consultation & Outpatient Lab',
      serviceSlug: 'demo-general-consultation-lab',
      summary: 'Sample medical appointment request listing with on-site pharmacy info.',
      priceAmount: 25000,
      currency: CurrencyCode.SSP,
      priceUnit: 'visit',
      rating: 4.6,
      reviews: 19,
    },
    {
      slug: 'demo-konyo-bistro',
      name: '[DEMO] Equatoria Taste Kitchen',
      tagline: 'Sample South Sudanese & East African restaurant',
      description: 'Demonstration restaurant listing serving freshly prepared kisra, grilled Nile perch, and takeaway orders.',
      neighbourhoodSlug: 'hai-malakal',
      addressLine: 'Hai Malakal Main Road (Demo Address)',
      categorySlug: 'restaurants-food-delivery',
      serviceTitle: '[DEMO] Grilled Nile Perch & Traditional Platter',
      serviceSlug: 'demo-grilled-nile-perch-platter',
      summary: 'Dine-in or local delivery across Hai Malakal, Juba Town, and Hai Cinema.',
      priceAmount: 18000,
      currency: CurrencyCode.SSP,
      priceUnit: 'meal',
      rating: 4.8,
      reviews: 35,
    },
    {
      slug: 'demo-custom-auto-garage',
      name: '[DEMO] Custom Road 4x4 Auto Care',
      tagline: 'Sample vehicle repair & roadside assistance',
      description: 'Demonstration vehicle diagnostics, tyre service, and 4x4 maintenance workshop near Custom.',
      neighbourhoodSlug: 'custom',
      addressLine: 'Custom Market Junction (Demo Workshop)',
      categorySlug: 'vehicle-services',
      serviceTitle: '[DEMO] 4x4 Vehicle Inspection & Emergency Mechanic',
      serviceSlug: 'demo-4x4-vehicle-mechanic',
      summary: 'Engine diagnostics, brake repair, and mobile roadside support in Juba.',
      priceAmount: 35000,
      currency: CurrencyCode.SSP,
      priceUnit: 'service',
      rating: 4.5,
      reviews: 12,
    },
    {
      slug: 'demo-nile-tech-hub',
      name: '[DEMO] Juba Digital & Computer Accessories',
      tagline: 'Sample electronics & IT retail marketplace store',
      description: 'Demonstration store for laptops, solar power banks, routers, and computer accessories in Juba Town.',
      neighbourhoodSlug: 'juba-town',
      addressLine: 'Juba Town Commercial Strip (Demo Shop)',
      categorySlug: 'telecom-technology',
      serviceTitle: '[DEMO] Laptops, Routers & IT Accessories Delivery',
      serviceSlug: 'demo-it-accessories-delivery',
      summary: 'Browse accessories, request quotes, and arrange same-day Juba pickup or delivery.',
      priceAmount: 45,
      currency: CurrencyCode.USD,
      priceUnit: 'item',
      rating: 4.6,
      reviews: 16,
    },
  ];

  for (const b of demoBusinesses) {
    const biz = await prisma.business.upsert({
      where: { slug: b.slug },
      update: {},
      create: {
        ownerId: businessOwnerId,
        cityId: juba.id,
        name: b.name,
        slug: b.slug,
        tagline: b.tagline,
        description: b.description,
        verificationStatus: VerificationStatus.VERIFIED,
        isFeatured: true,
        isDemo: true,
        averageRating: b.rating,
        reviewCount: b.reviews,
      },
    });

    const existingLoc = await prisma.serviceLocation.findFirst({
      where: { businessId: biz.id },
    });

    const loc =
      existingLoc ||
      (await prisma.serviceLocation.create({
        data: {
          cityId: juba.id,
          neighbourhoodId: neighbourhoodMap.get(b.neighbourhoodSlug),
          businessId: biz.id,
          label: b.name,
          addressLine: b.addressLine,
          isCoordinatesVerified: false, // Never fabricate GPS coordinates
        },
      }));

    await prisma.service.upsert({
      where: { slug: b.serviceSlug },
      update: {},
      create: {
        categoryId: categoryMap.get(b.categorySlug)!,
        businessId: biz.id,
        locationId: loc.id,
        title: b.serviceTitle,
        slug: b.serviceSlug,
        summary: b.summary,
        description: `${b.description} (Clearly marked as demonstration data for local JubaConnect testing.)`,
        priceAmount: b.priceAmount,
        currency: b.currency,
        priceUnit: b.priceUnit,
        tags: [b.categorySlug, b.neighbourhoodSlug, 'demo', 'juba'],
        isOpenNow: true,
        isBookable: true,
        isFeatured: true,
        isDemo: true,
        averageRating: b.rating,
        reviewCount: b.reviews,
      },
    });
  }

  // Seed Independent Provider Service
  const munukiLoc =
    (await prisma.serviceLocation.findFirst({ where: { label: 'Munuki Service Zone [DEMO]' } })) ||
    (await prisma.serviceLocation.create({
      data: {
        cityId: juba.id,
        neighbourhoodId: neighbourhoodMap.get('munuki'),
        label: 'Munuki Service Zone [DEMO]',
        addressLine: 'Mobile home visits across Munuki, Hai Cinema & Juba Town',
        isCoordinatesVerified: false,
      },
    }));

  await prisma.service.upsert({
    where: { slug: 'demo-home-plumber-solar-tech' },
    update: {},
    create: {
      categoryId: categoryMap.get('professional-domestic-services')!,
      providerId: demoProvider.id,
      locationId: munukiLoc.id,
      title: '[DEMO] Same-Day Home Plumber & Water Pump Repair',
      slug: 'demo-home-plumber-solar-tech',
      summary: 'Independent technician available today for pipe leaks, tank pumps, and solar inverter troubleshooting.',
      description: 'Demonstration independent service provider listing showing how Juba residents request local technicians and receive transparent quotes.',
      priceAmount: 15000,
      currency: CurrencyCode.SSP,
      priceUnit: 'callout',
      tags: ['plumber', 'technician', 'solar', 'home-repair', 'demo'],
      isOpenNow: true,
      isBookable: true,
      isFeatured: true,
      isDemo: true,
      averageRating: 4.8,
      reviewCount: 14,
    },
  });

  // 7. Seed Upcoming Demo Events
  const inTenDays = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
  const inTwentyDays = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000);

  await prisma.event.upsert({
    where: { slug: 'demo-juba-innovation-tech-summit' },
    update: {},
    create: {
      cityId: juba.id,
      title: '[DEMO] Juba Digital Commerce & Youth Innovation Forum',
      slug: 'demo-juba-innovation-tech-summit',
      description: 'Sample event bringing together local entrepreneurs, fintech builders, and students in Juba.',
      category: 'Business & Tech',
      venueName: '[DEMO] Juba Civic Conference Hall',
      venueAddress: 'Juba Town (Demo Venue)',
      startAt: inTenDays,
      ticketPrice: 0,
      currency: CurrencyCode.SSP,
      isPublished: true,
      isDemo: true,
    },
  });

  await prisma.event.upsert({
    where: { slug: 'demo-nile-cultural-weekend' },
    update: {},
    create: {
      cityId: juba.id,
      title: '[DEMO] White Nile Arts, Music & Food Weekend',
      slug: 'demo-nile-cultural-weekend',
      description: 'Sample cultural festival showcasing South Sudanese music, crafts, and local culinary traditions.',
      category: 'Culture & Music',
      venueName: '[DEMO] Nyakuron Cultural Grounds',
      venueAddress: 'Nyakuron, Juba (Demo Venue)',
      startAt: inTwentyDays,
      ticketPrice: 10000,
      currency: CurrencyCode.SSP,
      isPublished: true,
      isDemo: true,
    },
  });

  // 8. Seed Demo Civic Announcements
  const existingAnnouncement = await prisma.publicAnnouncement.findFirst({
    where: { title: '[DEMO] Welcome to JubaConnect Smart City Platform' },
  });
  if (!existingAnnouncement) {
    await prisma.publicAnnouncement.createMany({
      data: [
        {
          cityId: juba.id,
          title: '[DEMO] Welcome to JubaConnect Smart City Platform',
          body: 'Explore all 25 Juba city service categories, create a Resident or Visitor profile, or register your business for verification.',
          category: 'Platform Update',
          isEmergency: false,
          isPublished: true,
          isDemo: true,
        },
        {
          cityId: juba.id,
          title: '[DEMO] Airport Road Maintenance Advisory (Sample Notice)',
          body: 'Sample civic notice demonstrating how authorized municipal departments publish traffic and infrastructure updates to Juba residents.',
          category: 'Infrastructure',
          isEmergency: false,
          isPublished: true,
          isDemo: true,
        },
      ],
    });
  }

  // 9. Seed Emergency Contact Templates (Never fabricating real phone numbers!)
  const existingEmergency = await prisma.emergencyContact.findFirst({
    where: { cityId: juba.id },
  });
  if (!existingEmergency) {
    await prisma.emergencyContact.createMany({
      data: [
        {
          cityId: juba.id,
          serviceName: 'Juba Police Emergency Desk (Verification Required)',
          category: 'Police',
          phoneNumber: null, // Must be verified by Admin before publishing real hotline
          address: 'Juba Central Police Headquarters (Verify official address)',
          description: 'Placeholder record awaiting official administrator verification of live police emergency numbers.',
          verificationStatus: VerificationStatus.PENDING,
          isPublished: true,
          isDemo: true,
          displayOrder: 1,
        },
        {
          cityId: juba.id,
          serviceName: 'Emergency Ambulance & Medical Dispatch (Verification Required)',
          category: 'Ambulance',
          phoneNumber: null,
          address: 'Juba Teaching Hospital Corridor (Verify official dispatch)',
          description: 'Placeholder record awaiting administrator verification of active 24/7 ambulance contact numbers.',
          verificationStatus: VerificationStatus.PENDING,
          isPublished: true,
          isDemo: true,
          displayOrder: 2,
        },
        {
          cityId: juba.id,
          serviceName: 'Fire & Rescue Services (Verification Required)',
          category: 'Fire',
          phoneNumber: null,
          address: 'Juba City Fire Station (Verify official address)',
          description: 'Placeholder record awaiting official administrator verification.',
          verificationStatus: VerificationStatus.PENDING,
          isPublished: true,
          isDemo: true,
          displayOrder: 3,
        },
      ],
    });
  }

  // 10. Phase 3 Seed Data: Marketplace, Food Menus, Properties & Drivers (All clearly marked [DEMO])
  const productCategories = [
    { name: 'Electronics & Accessories', slug: 'electronics', description: 'Laptops, routers, solar banks, and mobile gear' },
    { name: 'Groceries & Fresh Produce', slug: 'groceries', description: 'Everyday staples, fresh produce, and pantry items' },
    { name: 'Household & Solar', slug: 'household-solar', description: 'Solar kits, home appliances, and furniture' },
    { name: 'Construction Materials', slug: 'construction-materials', description: 'Cement, hardware, and building supplies' },
  ];

  const prodCatMap = new Map<string, string>();
  for (const pc of productCategories) {
    const record = await prisma.productCategory.upsert({
      where: { slug: pc.slug },
      update: {},
      create: pc,
    });
    prodCatMap.set(pc.slug, record.id);
  }

  const techBiz = await prisma.business.findUnique({ where: { slug: 'demo-nile-tech-hub' } });
  if (techBiz) {
    const demoProducts = [
      {
        slug: 'demo-solar-power-station-300w',
        name: '[DEMO] 300W Portable Solar Power Station',
        description: 'Sample backup power station with AC outlet and USB-C fast charging for homes and offices in Juba.',
        price: 185,
        currency: CurrencyCode.USD,
        categorySlug: 'household-solar',
        stock: 14,
      },
      {
        slug: 'demo-4g-lte-wifi-router',
        name: '[DEMO] Unlocked 4G LTE Portable Wi-Fi Router',
        description: 'Sample dual-band mobile router compatible with local South Sudanese SIM cards.',
        price: 55,
        currency: CurrencyCode.USD,
        categorySlug: 'electronics',
        stock: 22,
      },
      {
        slug: 'demo-juba-arabica-coffee-1kg',
        name: '[DEMO] South Sudanese Highlands Coffee Beans (1kg)',
        description: 'Sample locally roasted whole-bean coffee pack for pickup or Juba delivery.',
        price: 22000,
        currency: CurrencyCode.SSP,
        categorySlug: 'groceries',
        stock: 30,
      },
    ];

    for (const prod of demoProducts) {
      const createdProd = await prisma.product.upsert({
        where: { slug: prod.slug },
        update: {},
        create: {
          businessId: techBiz.id,
          productCategoryId: prodCatMap.get(prod.categorySlug)!,
          name: prod.name,
          slug: prod.slug,
          description: prod.description,
          price: prod.price,
          currency: prod.currency,
          isDemo: true,
        },
      });
      await prisma.inventory.upsert({
        where: { productId: createdProd.id },
        update: {},
        create: {
          productId: createdProd.id,
          quantityAvailable: prod.stock,
        },
      });
    }
  }

  // Restaurant & Digital Menu
  const bistroBiz = await prisma.business.findUnique({ where: { slug: 'demo-konyo-bistro' } });
  if (bistroBiz) {
    const existingRest = await prisma.restaurant.findFirst({ where: { businessId: bistroBiz.id } });
    const rest =
      existingRest ||
      (await prisma.restaurant.create({
        data: {
          businessId: bistroBiz.id,
          cuisineTypes: ['South Sudanese', 'East African', 'Grill'],
          supportsDelivery: true,
          supportsPickup: true,
          estimatedPrepMinutes: 30,
          deliveryFee: 5000,
          currency: CurrencyCode.SSP,
          isOpen: true,
          isDemo: true,
        },
      }));

    const existingMenuCount = await prisma.menu.count({ where: { restaurantId: rest.id } });
    if (existingMenuCount === 0) {
      await prisma.menu.createMany({
        data: [
          {
            restaurantId: rest.id,
            name: '[DEMO] Grilled White Nile Perch',
            category: 'Mains',
            description: 'Freshly charcoal-grilled fish served with salad and choice of rice or posho.',
            price: 22000,
            currency: CurrencyCode.SSP,
          },
          {
            restaurantId: rest.id,
            name: '[DEMO] Traditional Kisra & Beef Stew',
            category: 'Mains',
            description: 'Soft fermented kisra served with rich spiced beef & okra stew.',
            price: 16000,
            currency: CurrencyCode.SSP,
          },
          {
            restaurantId: rest.id,
            name: '[DEMO] Fresh Juba Mango & Hibiscus Juice',
            category: 'Beverages',
            description: 'Chilled freshly blended seasonal fruit juice.',
            price: 5000,
            currency: CurrencyCode.SSP,
          },
        ],
      });
    }
  }

  // Accommodation Properties & Room Units
  const suitesBiz = await prisma.business.findUnique({ where: { slug: 'demo-white-nile-suites' } });
  if (suitesBiz) {
    const hotelProp = await prisma.property.upsert({
      where: { slug: 'demo-white-nile-hotel-hai-cinema' },
      update: {},
      create: {
        businessId: suitesBiz.id,
        neighbourhoodId: neighbourhoodMap.get('hai-cinema'),
        title: '[DEMO] White Nile Riverside Hotel',
        slug: 'demo-white-nile-hotel-hai-cinema',
        listingType: PropertyListingType.HOTEL_ROOM,
        description: 'Sample hotel listing with backup generator, Wi-Fi, airport shuttle, and secure compound.',
        address: 'Hai Cinema Corridor (Demo Property)',
        bedrooms: 1,
        bathrooms: 1,
        amenities: ['Wi-Fi', 'Air Conditioning', '24/7 Power Backup', 'Airport Shuttle', 'Breakfast'],
        isDemo: true,
      },
    });

    const aptProp = await prisma.property.upsert({
      where: { slug: 'demo-hai-malakal-2br-apartment' },
      update: {},
      create: {
        businessId: suitesBiz.id,
        neighbourhoodId: neighbourhoodMap.get('hai-malakal'),
        title: '[DEMO] Furnished 2-Bedroom Serviced Apartment',
        slug: 'demo-hai-malakal-2br-apartment',
        listingType: PropertyListingType.APARTMENT_RENT,
        description: 'Sample long-stay furnished apartment ideal for NGO staff, visitors, and families.',
        address: 'Hai Malakal Residential Street (Demo Property)',
        bedrooms: 2,
        bathrooms: 2,
        areaSqm: 110,
        amenities: ['Furnished', 'Solar + Generator', 'Water Tank', 'Security Guard', 'Parking'],
        isDemo: true,
      },
    });

    const hotelUnits = await prisma.accommodationListing.count({ where: { propertyId: hotelProp.id } });
    if (hotelUnits === 0) {
      await prisma.accommodationListing.createMany({
        data: [
          {
            propertyId: hotelProp.id,
            unitName: 'Standard Deluxe Room',
            pricePerPeriod: 85,
            periodUnit: 'night',
            currency: CurrencyCode.USD,
            maxGuests: 2,
            availableUnits: 5,
          },
          {
            propertyId: hotelProp.id,
            unitName: 'Executive Suite',
            pricePerPeriod: 130,
            periodUnit: 'night',
            currency: CurrencyCode.USD,
            maxGuests: 3,
            availableUnits: 2,
          },
        ],
      });
    }

    const aptUnits = await prisma.accommodationListing.count({ where: { propertyId: aptProp.id } });
    if (aptUnits === 0) {
      await prisma.accommodationListing.create({
        data: {
          propertyId: aptProp.id,
          unitName: 'Full 2BR Furnished Unit',
          pricePerPeriod: 1200,
          periodUnit: 'month',
          currency: CurrencyCode.USD,
          maxGuests: 4,
          availableUnits: 2,
        },
      });
    }
  }

  // Verified Demo Driver & Vehicles
  const demoDriver = await prisma.driver.upsert({
    where: { userId: providerUserId },
    update: {},
    create: {
      userId: providerUserId,
      licenseNumber: 'DEMO-SS-DL-0042',
      verificationStatus: VerificationStatus.VERIFIED,
      isAvailable: true,
      locationConsentGranted: false,
      averageRating: 4.9,
      completedTrips: 64,
      isDemo: true,
    },
  });

  await prisma.vehicle.upsert({
    where: { plateNumber: 'DEMO-CE-101A' },
    update: {},
    create: {
      driverId: demoDriver.id,
      transportType: TransportType.AIRPORT_TRANSFER,
      make: 'Toyota',
      model: 'Premio Sedan (AC)',
      year: 2019,
      color: 'Silver',
      plateNumber: 'DEMO-CE-101A',
      capacity: 4,
    },
  });

  await prisma.vehicle.upsert({
    where: { plateNumber: 'DEMO-CE-404X' },
    update: {},
    create: {
      driverId: demoDriver.id,
      transportType: TransportType.CAR_RENTAL,
      make: 'Toyota',
      model: 'Land Cruiser Prado 4x4',
      year: 2021,
      color: 'White',
      plateNumber: 'DEMO-CE-404X',
      capacity: 6,
    },
  });

  // 11. Phase 4 Seed Data: Jobs & Civic/Government Directory (Clearly marked [DEMO] & unauthorized until official approval)
  if (techBiz) {
    await prisma.jobListing.upsert({
      where: { slug: 'demo-it-network-support-technician' },
      update: {},
      create: {
        businessId: techBiz.id,
        title: '[DEMO] IT & Network Support Technician',
        slug: 'demo-it-network-support-technician',
        description: 'Sample job advertisement for maintaining office Wi-Fi networks, laptops, and solar backup equipment in Juba.',
        requirements: 'Diploma in IT or Computer Science, hands-on networking skills, fluent in English or Juba Arabic.',
        jobType: JobType.FULL_TIME,
        locationText: 'Juba Town, South Sudan',
        salaryMin: 600,
        salaryMax: 900,
        currency: CurrencyCode.USD,
        isDemo: true,
      },
    });

    await prisma.jobListing.upsert({
      where: { slug: 'demo-digital-operations-intern' },
      update: {},
      create: {
        businessId: techBiz.id,
        title: '[DEMO] Smart City Operations & Data Intern',
        slug: 'demo-digital-operations-intern',
        description: 'Sample 6-month paid internship supporting business onboarding, directory accuracy, and customer service in Juba.',
        requirements: 'University student or recent graduate based in Juba.',
        jobType: JobType.INTERNSHIP,
        locationText: 'Hai Cinema, Juba',
        salaryMin: 250,
        salaryMax: 350,
        currency: CurrencyCode.USD,
        isDemo: true,
      },
    });
  }

  const instManagerId = userMap.get(RoleType.GOVERNMENT_INSTITUTION);
  await prisma.governmentInstitution.upsert({
    where: { slug: 'demo-juba-municipal-services-guide' },
    update: {},
    create: {
      cityId: juba.id,
      managerUserId: instManagerId,
      name: '[DEMO] Juba Municipal Services Information Entry',
      slug: 'demo-juba-municipal-services-guide',
      institutionType: 'Municipal Office',
      description: 'Sample directory record showing how public municipal services, business permits, and waste management contacts are presented once officially authorized.',
      verifiedAddress: 'Central Juba Administrative Area (Pending Official Verification)',
      serviceRequirements: 'Requirements must be confirmed directly with the official municipal office prior to visit.',
      applicationProcedure: 'This is a demonstration placeholder entry. Official digital integration requires formal institutional authorization.',
      isOfficiallyAuthorized: false,
      verificationStatus: VerificationStatus.PENDING,
      isDemo: true,
    },
  });

  await prisma.governmentInstitution.upsert({
    where: { slug: 'demo-business-registration-info' },
    update: {},
    create: {
      cityId: juba.id,
      managerUserId: instManagerId,
      name: '[DEMO] Business Registration & Licensing Guide',
      slug: 'demo-business-registration-info',
      institutionType: 'Public Registry',
      description: 'Sample informational guide for entrepreneurs seeking business registration and licensing procedures in Juba.',
      verifiedAddress: 'Juba Town Ministries Complex Corridor (Pending Official Verification)',
      serviceRequirements: 'Valid identification, proposed company name, and official registration forms (confirm current requirements in person).',
      applicationProcedure: 'Placeholder informational record — not officially integrated until formal authorization is granted.',
      isOfficiallyAuthorized: false,
      verificationStatus: VerificationStatus.PENDING,
      isDemo: true,
    },
  });

  console.log('✅ Seed completed successfully!');
  console.log('   - 1 City (Juba, South Sudan)');
  console.log(`   - ${JUBA_NEIGHBOURHOODS.length} Neighbourhoods`);
  console.log(`   - ${TWENTY_FIVE_CATEGORIES.length} Service Categories + Subcategories`);
  console.log(`   - ${demoUsers.length} Demo Users (Password: JubaConnect123!)`);
  console.log('   - Clearly marked [DEMO] businesses, services, events & civic notices');
}

main()
  .catch((error) => {
    console.error('❌ Error seeding JubaConnect database:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
