export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'JubaConnect Smart City Platform API',
    version: '1.0.0',
    description:
      'REST & Real-time API for JubaConnect – One City. One Platform. Every Service. (Juba City, South Sudan).',
  },
  servers: [{ url: 'http://localhost:4000/api/v1', description: 'Local Development Server' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  paths: {
    '/health': {
      get: {
        summary: 'API & PostgreSQL health check',
        tags: ['System'],
        responses: { '200': { description: 'Service healthy and connected to PostgreSQL' } },
      },
    },
    '/auth/register': {
      post: {
        summary: 'Register a Resident, Visitor, Business Owner, or Independent Service Provider',
        tags: ['Authentication'],
        responses: {
          '201': { description: 'Account created and JWT tokens issued' },
          '409': { description: 'Email or phone already registered' },
        },
      },
    },
    '/auth/login': {
      post: {
        summary: 'Authenticate and receive JWT access + refresh tokens',
        tags: ['Authentication'],
        responses: { '200': { description: 'Authenticated successfully' } },
      },
    },
    '/auth/refresh': {
      post: {
        summary: 'Rotate refresh token and issue a fresh access token',
        tags: ['Authentication'],
        responses: { '200': { description: 'Tokens rotated' } },
      },
    },
    '/auth/me': {
      get: {
        summary: 'Get authenticated user profile, roles, and activity counters',
        tags: ['Authentication'],
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Current user profile' } },
      },
    },
    '/directory/homepage': {
      get: {
        summary: 'Aggregated dynamic Smart City homepage payload',
        tags: ['Directory'],
        responses: { '200': { description: 'Homepage data returned' } },
      },
    },
    '/directory/categories': {
      get: {
        summary: 'List all active city service categories (25+)',
        tags: ['Directory'],
        responses: { '200': { description: 'Categories list' } },
      },
      post: {
        summary: 'Admin: Dynamically create a new service category',
        tags: ['Directory'],
        security: [{ bearerAuth: [] }],
        responses: { '201': { description: 'Category created' } },
      },
    },
    '/directory/services': {
      get: {
        summary: 'Search and filter Juba services by keyword, category, neighbourhood, price, rating, and open status',
        tags: ['Directory'],
        responses: { '200': { description: 'Paginated matching services' } },
      },
    },
    '/civic/emergency': {
      get: {
        summary: 'Published emergency contacts and safety alerts',
        tags: ['Civic & Emergency'],
        responses: { '200': { description: 'Emergency centre data' } },
      },
    },
    '/civic/reports': {
      post: {
        summary: 'Submit a community city infrastructure or safety report',
        tags: ['Civic & Emergency'],
        security: [{ bearerAuth: [] }],
        responses: { '201': { description: 'Report logged with tracking reference' } },
      },
    },
    '/admin/overview': {
      get: {
        summary: 'Admin-only executive platform KPIs and recent audit logs',
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Admin overview metrics' } },
      },
    },
    '/map/markers': {
      get: {
        summary: 'Interactive Juba City Map markers with optional Haversine distance calculation',
        tags: ['Map & Discovery'],
        responses: { '200': { description: 'Pinned map markers and unpinned listings' } },
      },
    },
    '/map/locations/{id}': {
      patch: {
        summary: 'Business owner or Admin updates verified GPS coordinates for a location',
        tags: ['Map & Discovery'],
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Location coordinates updated' } },
      },
    },
    '/providers/businesses/{slug}': {
      get: {
        summary: 'Public Business Profile with services, hours, locations, and reviews',
        tags: ['Providers & Businesses'],
        responses: { '200': { description: 'Business profile details' } },
      },
    },
    '/providers/me/workspace': {
      get: {
        summary: 'Authenticated Business Owner or Service Provider workspace',
        tags: ['Providers & Businesses'],
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Owned businesses, provider profile, and verifications' } },
      },
    },
    '/providers/businesses': {
      post: {
        summary: 'Create a new business profile with location and operating hours',
        tags: ['Providers & Businesses'],
        security: [{ bearerAuth: [] }],
        responses: { '201': { description: 'Business created' } },
      },
    },
    '/providers/services': {
      post: {
        summary: 'Create a new searchable service listing under any city category',
        tags: ['Providers & Businesses'],
        security: [{ bearerAuth: [] }],
        responses: { '201': { description: 'Service created' } },
      },
    },
    '/providers/verifications': {
      post: {
        summary: 'Submit business or independent provider verification documents',
        tags: ['Providers & Businesses'],
        security: [{ bearerAuth: [] }],
        responses: { '201': { description: 'Verification request queued for admin review' } },
      },
    },
    '/admin/verifications': {
      get: {
        summary: 'Admin: List pending and historical verification requests',
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Verification requests list' } },
      },
    },
    '/admin/verifications/{id}': {
      patch: {
        summary: 'Admin: Approve (VERIFIED) or reject (REJECTED) a verification request',
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Verification decision recorded' } },
      },
    },
    '/bookings': {
      post: {
        summary: 'Create a universal service booking with reference and provider notification',
        tags: ['Bookings'],
        security: [{ bearerAuth: [] }],
        responses: { '201': { description: 'Booking created' } },
      },
    },
    '/bookings/mine': {
      get: {
        summary: 'List authenticated customer bookings',
        tags: ['Bookings'],
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Customer bookings list' } },
      },
    },
    '/bookings/provider': {
      get: {
        summary: 'List incoming booking requests for Business Owners and Service Providers',
        tags: ['Bookings'],
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Provider bookings list' } },
      },
    },
    '/transport/drivers': {
      get: {
        summary: 'List available verified drivers and vehicles in Juba',
        tags: ['Transportation'],
        responses: { '200': { description: 'Available drivers & vehicles' } },
      },
    },
    '/transport/requests': {
      post: {
        summary: 'Request a taxi, airport transfer, car rental, motorcycle, or vehicle towing',
        tags: ['Transportation'],
        security: [{ bearerAuth: [] }],
        responses: { '201': { description: 'Transport request created' } },
      },
    },
    '/marketplace/products': {
      get: {
        summary: 'Browse marketplace products with live inventory counts',
        tags: ['Marketplace'],
        responses: { '200': { description: 'Products catalogue' } },
      },
    },
    '/marketplace/orders/checkout': {
      post: {
        summary: 'Atomic cart checkout with stock verification and per-seller order creation',
        tags: ['Marketplace'],
        security: [{ bearerAuth: [] }],
        responses: { '201': { description: 'Orders created and inventory updated' } },
      },
    },
    '/food/restaurants': {
      get: {
        summary: 'List Juba restaurants with active digital menus',
        tags: ['Food Delivery'],
        responses: { '200': { description: 'Restaurants and menus' } },
      },
    },
    '/food/orders': {
      post: {
        summary: 'Place a delivery or pickup food order',
        tags: ['Food Delivery'],
        security: [{ bearerAuth: [] }],
        responses: { '201': { description: 'Food order placed' } },
      },
    },
    '/accommodation/properties': {
      get: {
        summary: 'Search hotels, apartments, house rentals, offices, and real estate listings',
        tags: ['Accommodation'],
        responses: { '200': { description: 'Properties and unit availability' } },
      },
    },
    '/accommodation/reserve': {
      post: {
        summary: 'Reserve a hotel room or apartment unit',
        tags: ['Accommodation'],
        security: [{ bearerAuth: [] }],
        responses: { '201': { description: 'Accommodation reservation created' } },
      },
    },
    '/payments/methods': {
      get: {
        summary: 'List configurable enabled payment methods',
        tags: ['Payments'],
        responses: { '200': { description: 'Enabled methods and security policy' } },
      },
    },
    '/payments/initiate': {
      post: {
        summary: 'Initiate a payment and generate receipt number for booking/order',
        tags: ['Payments'],
        security: [{ bearerAuth: [] }],
        responses: { '201': { description: 'Payment initiated' } },
      },
    },
    '/reviews': {
      get: { summary: 'List visible service/business reviews', tags: ['Reviews'], responses: { '200': { description: 'Reviews list' } } },
      post: {
        summary: 'Submit a review (verified badge awarded only for confirmed/completed bookings)',
        tags: ['Reviews'],
        security: [{ bearerAuth: [] }],
        responses: { '201': { description: 'Review created' } },
      },
    },
    '/communications/notifications': {
      get: {
        summary: 'Get authenticated user notifications and unread count',
        tags: ['Communications'],
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Notifications list' } },
      },
    },
    '/communications/messages': {
      post: {
        summary: 'Send internal message between customer and provider',
        tags: ['Communications'],
        security: [{ bearerAuth: [] }],
        responses: { '201': { description: 'Message delivered' } },
      },
    },
    '/events': {
      get: { summary: 'Discover Juba events', tags: ['Events'], responses: { '200': { description: 'Events list' } } },
    },
    '/events/{id}/tickets': {
      post: {
        summary: 'Book event tickets with unique ticket code',
        tags: ['Events'],
        security: [{ bearerAuth: [] }],
        responses: { '201': { description: 'Ticket issued' } },
      },
    },
    '/jobs': {
      get: { summary: 'Browse Juba jobs, internships, and freelance opportunities', tags: ['Jobs'], responses: { '200': { description: 'Jobs list' } } },
    },
    '/jobs/{id}/apply': {
      post: {
        summary: 'Apply for a Juba job with cover letter and CV reference',
        tags: ['Jobs'],
        security: [{ bearerAuth: [] }],
        responses: { '201': { description: 'Application submitted' } },
      },
    },
  },
};
