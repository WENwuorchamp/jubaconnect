import { PrismaClient, RoleType } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const JUBA_NEIGHBOURHOODS = [
  { name: 'Juba Town', slug: 'juba-town', isPopular: true, description: 'Central commercial and administrative hub of Juba.' },
  { name: 'Hai Cinema', slug: 'hai-cinema', isPopular: true, description: 'Residential, hospitality, and business district.' },
  { name: 'Munuki', slug: 'munuki', isPopular: true, description: 'Major residential and commercial neighbourhood.' },
  { name: 'Konyo Konyo', slug: 'konyo-konyo', isPopular: true, description: 'Primary market, trade, and transport hub.' },
  { name: 'Hai Malakal', slug: 'hai-malakal', isPopular: true, description: 'Residential and diplomatic district near central Juba.' },
  { name: 'Tongpiny', slug: 'tongpiny', isPopular: true, description: 'Residential area close to Juba International Airport.' },
  { name: 'Juba Airport Area', slug: 'juba-airport-area', isPopular: true, description: 'Airport corridor for transfers, hotels, and travel services.' },
  { name: 'Jebel', slug: 'jebel', isPopular: false, description: 'Western market and residential area.' },
  { name: 'Gudele', slug: 'gudele', isPopular: false, description: 'Residential community in western Juba.' },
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

const PRODUCT_CATEGORIES = [
  { name: 'Electronics & Accessories', slug: 'electronics', description: 'Laptops, phones, routers, and accessories' },
  { name: 'Groceries & Fresh Produce', slug: 'groceries', description: 'Food staples, beverages, and fresh market produce' },
  { name: 'Household & Solar', slug: 'household-solar', description: 'Solar panels, inverters, furniture, and appliances' },
  { name: 'Clothing & Fashion', slug: 'clothing-fashion', description: 'Apparel, footwear, and tailoring' },
  { name: 'Construction Materials', slug: 'construction-materials', description: 'Cement, steel, tools, and hardware' },
  { name: 'Agricultural Products', slug: 'agricultural-products', description: 'Seeds, grains, and farm supplies' },
];

async function main() {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminEmail || !adminPassword || adminPassword.length < 10) {
    console.error('❌ Production seed requires ADMIN_EMAIL and ADMIN_PASSWORD (min 10 chars).');
    console.error('   Example:');
    console.error('   ADMIN_EMAIL="admin@jubaconnect.ss" ADMIN_PASSWORD="YourStrongPassword123!" npm run db:seed:prod');
    process.exit(1);
  }

  console.log('🚀 Bootstrapping JubaConnect with clean production foundation (ZERO demo records)...');

  // 1. Primary City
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

  // 2. Real Juba Neighbourhoods
  for (const area of JUBA_NEIGHBOURHOODS) {
    await prisma.neighbourhood.upsert({
      where: { cityId_slug: { cityId: juba.id, slug: area.slug } },
      update: { isPopular: area.isPopular, description: area.description },
      create: { cityId: juba.id, ...area },
    });
  }

  // 3. All 25 Service Categories & Subcategories
  for (const cat of TWENTY_FIVE_CATEGORIES) {
    const createdCat = await prisma.serviceCategory.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, description: cat.description, icon: cat.icon, displayOrder: cat.order },
      create: { name: cat.name, slug: cat.slug, description: cat.description, icon: cat.icon, displayOrder: cat.order },
    });
    for (let i = 0; i < cat.subs.length; i++) {
      const subName = cat.subs[i];
      const subSlug = subName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      await prisma.serviceSubcategory.upsert({
        where: { categoryId_slug: { categoryId: createdCat.id, slug: subSlug } },
        update: { name: subName, displayOrder: i + 1 },
        create: { categoryId: createdCat.id, name: subName, slug: subSlug, displayOrder: i + 1 },
      });
    }
  }

  // 4. Core Marketplace Product Categories
  for (const pc of PRODUCT_CATEGORIES) {
    await prisma.productCategory.upsert({
      where: { slug: pc.slug },
      update: {},
      create: pc,
    });
  }

  // 5. Real Super Admin Account (from env vars — creates or promotes existing account)
  const passwordHash = await bcrypt.hash(adminPassword, 12);
  const adminUser = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      passwordHash,
      primaryRole: RoleType.ADMIN,
      emailVerified: true,
      emailVerifiedAt: new Date(),
    },
    create: {
      email: adminEmail,
      passwordHash,
      primaryRole: RoleType.ADMIN,
      emailVerified: true,
      emailVerifiedAt: new Date(),
      roles: { create: [{ role: RoleType.ADMIN }] },
      profile: {
        create: {
          firstName: 'JubaConnect',
          lastName: 'Administrator',
          displayName: 'JubaConnect Administrator',
          neighbourhoodName: 'Juba Town',
        },
      },
    },
  });

  await prisma.userRole.upsert({
    where: { userId_role: { userId: adminUser.id, role: RoleType.ADMIN } },
    update: {},
    create: { userId: adminUser.id, role: RoleType.ADMIN },
  });

  console.log('✅ Clean production foundation ready!');
  console.log(`   - Super Admin: ${adminEmail}`);
  console.log('   - 1 City (Juba, South Sudan) + 12 Neighbourhoods');
  console.log('   - 25 Service Categories + Subcategories + 6 Product Categories');
  console.log('   - 0 demo listings / 0 fake businesses');
}

main()
  .catch((err) => {
    console.error('❌ Production seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
