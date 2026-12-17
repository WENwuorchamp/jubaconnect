import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const confirmed = process.argv.includes('--confirm');

  const demoUsers = await prisma.user.findMany({
    where: { email: { endsWith: '@demo.jubaconnect.local' } },
    select: { id: true },
  });
  const demoUserIds = demoUsers.map((u) => u.id);

  const demoBusinesses = await prisma.business.findMany({
    where: {
      OR: [
        { isDemo: true },
        ...(demoUserIds.length > 0 ? [{ ownerId: { in: demoUserIds } }] : []),
      ],
    },
    select: { id: true },
  });
  const demoBusinessIds = demoBusinesses.map((b) => b.id);

  const demoProviders = await prisma.serviceProvider.findMany({
    where: {
      OR: [
        { isDemo: true },
        ...(demoUserIds.length > 0 ? [{ userId: { in: demoUserIds } }] : []),
      ],
    },
    select: { id: true },
  });
  const demoProviderIds = demoProviders.map((p) => p.id);

  const demoDrivers = await prisma.driver.findMany({
    where: {
      OR: [
        { isDemo: true },
        ...(demoUserIds.length > 0 ? [{ userId: { in: demoUserIds } }] : []),
      ],
    },
    select: { id: true },
  });
  const demoDriverIds = demoDrivers.map((d) => d.id);

  const demoRestaurants = await prisma.restaurant.findMany({
    where: {
      OR: [
        { isDemo: true },
        ...(demoBusinessIds.length > 0 ? [{ businessId: { in: demoBusinessIds } }] : []),
      ],
    },
    select: { id: true },
  });
  const demoRestaurantIds = demoRestaurants.map((r) => r.id);

  const demoProducts = await prisma.product.findMany({
    where: {
      OR: [
        { isDemo: true },
        ...(demoBusinessIds.length > 0 ? [{ businessId: { in: demoBusinessIds } }] : []),
      ],
    },
    select: { id: true },
  });
  const demoProductIds = demoProducts.map((p) => p.id);

  const demoServices = await prisma.service.findMany({
    where: {
      OR: [
        { isDemo: true },
        ...(demoBusinessIds.length > 0 ? [{ businessId: { in: demoBusinessIds } }] : []),
        ...(demoProviderIds.length > 0 ? [{ providerId: { in: demoProviderIds } }] : []),
      ],
    },
    select: { id: true },
  });
  const demoServiceIds = demoServices.map((s) => s.id);

  const demoInstitutions = await prisma.governmentInstitution.findMany({
    where: {
      OR: [
        { isDemo: true },
        ...(demoUserIds.length > 0 ? [{ managerUserId: { in: demoUserIds } }] : []),
      ],
    },
    select: { id: true },
  });
  const demoInstitutionIds = demoInstitutions.map((i) => i.id);

  const counts = {
    demoServices: demoServiceIds.length,
    demoBusinesses: demoBusinessIds.length,
    demoProviders: demoProviderIds.length,
    demoDrivers: demoDriverIds.length,
    demoProducts: demoProductIds.length,
    demoProperties: await prisma.property.count({
      where: {
        OR: [
          { isDemo: true },
          ...(demoBusinessIds.length > 0 ? [{ businessId: { in: demoBusinessIds } }] : []),
        ],
      },
    }),
    demoRestaurants: demoRestaurantIds.length,
    demoEvents: await prisma.event.count({
      where: {
        OR: [
          { isDemo: true },
          ...(demoBusinessIds.length > 0 ? [{ businessId: { in: demoBusinessIds } }] : []),
        ],
      },
    }),
    demoJobs: await prisma.jobListing.count({
      where: {
        OR: [
          { isDemo: true },
          ...(demoBusinessIds.length > 0 ? [{ businessId: { in: demoBusinessIds } }] : []),
        ],
      },
    }),
    demoAnnouncements: await prisma.publicAnnouncement.count({ where: { isDemo: true } }),
    demoEmergencyContacts: await prisma.emergencyContact.count({ where: { isDemo: true } }),
    demoInstitutions: demoInstitutionIds.length,
    demoUsers: demoUserIds.length,
  };

  console.log('📊 Demo records currently in database:', counts);

  if (!confirmed) {
    console.log('\n⚠️  Dry run only — no records were deleted.');
    console.log('   To permanently remove ONLY demo records (keeping real users, businesses, and all 25 categories):');
    console.log('   npm run db:purge-demo\n');
    return;
  }

  console.log('\n🧹 Purging all [DEMO] records (and dependent demo transactions) while preserving real data & city structure...');

  await prisma.$transaction(async (tx) => {
    // 1. Find dependent Bookings, Orders, and FoodOrders tied to demo records/users
    const bookingWhereOr = [
      ...(demoUserIds.length > 0 ? [{ userId: { in: demoUserIds } }] : []),
      ...(demoBusinessIds.length > 0 ? [{ businessId: { in: demoBusinessIds } }] : []),
      ...(demoProviderIds.length > 0 ? [{ providerId: { in: demoProviderIds } }] : []),
      ...(demoServiceIds.length > 0
        ? [{ items: { some: { serviceId: { in: demoServiceIds } } } }]
        : []),
    ];
    const demoBookings = bookingWhereOr.length
      ? await tx.booking.findMany({ where: { OR: bookingWhereOr }, select: { id: true } })
      : [];
    const demoBookingIds = demoBookings.map((b) => b.id);

    const orderWhereOr = [
      ...(demoUserIds.length > 0 ? [{ userId: { in: demoUserIds } }] : []),
      ...(demoBusinessIds.length > 0 ? [{ businessId: { in: demoBusinessIds } }] : []),
      ...(demoProductIds.length > 0
        ? [{ items: { some: { productId: { in: demoProductIds } } } }]
        : []),
    ];
    const demoOrders = orderWhereOr.length
      ? await tx.order.findMany({ where: { OR: orderWhereOr }, select: { id: true } })
      : [];
    const demoOrderIds = demoOrders.map((o) => o.id);

    const foodOrderWhereOr = [
      ...(demoUserIds.length > 0 ? [{ userId: { in: demoUserIds } }] : []),
      ...(demoRestaurantIds.length > 0 ? [{ restaurantId: { in: demoRestaurantIds } }] : []),
    ];
    const demoFoodOrders = foodOrderWhereOr.length
      ? await tx.foodOrder.findMany({ where: { OR: foodOrderWhereOr }, select: { id: true } })
      : [];
    const demoFoodOrderIds = demoFoodOrders.map((f) => f.id);

    // 2. Delete Payments referencing demo users / bookings / orders / foodOrders first
    const paymentWhereOr = [
      ...(demoUserIds.length > 0 ? [{ userId: { in: demoUserIds } }] : []),
      ...(demoBookingIds.length > 0 ? [{ bookingId: { in: demoBookingIds } }] : []),
      ...(demoOrderIds.length > 0 ? [{ orderId: { in: demoOrderIds } }] : []),
      ...(demoFoodOrderIds.length > 0 ? [{ foodOrderId: { in: demoFoodOrderIds } }] : []),
    ];
    if (paymentWhereOr.length > 0) {
      await tx.payment.deleteMany({ where: { OR: paymentWhereOr } });
    }

    // 3. Delete demo Bookings, Orders, FoodOrders, TransportRequests, EventTickets, Verifications, CityReports
    if (demoBookingIds.length > 0) {
      await tx.booking.deleteMany({ where: { id: { in: demoBookingIds } } });
    }
    if (demoOrderIds.length > 0) {
      await tx.order.deleteMany({ where: { id: { in: demoOrderIds } } });
    }
    if (demoFoodOrderIds.length > 0) {
      await tx.foodOrder.deleteMany({ where: { id: { in: demoFoodOrderIds } } });
    }

    const transportWhereOr = [
      ...(demoUserIds.length > 0 ? [{ userId: { in: demoUserIds } }] : []),
      ...(demoDriverIds.length > 0 ? [{ driverId: { in: demoDriverIds } }] : []),
    ];
    if (transportWhereOr.length > 0) {
      await tx.transportRequest.deleteMany({ where: { OR: transportWhereOr } });
    }

    if (demoUserIds.length > 0) {
      await tx.eventTicket.deleteMany({ where: { userId: { in: demoUserIds } } });
      await tx.verificationRequest.deleteMany({
        where: {
          OR: [{ submittedById: { in: demoUserIds } }, { reviewedById: { in: demoUserIds } }],
        },
      });
    }

    const reportWhereOr = [
      ...(demoUserIds.length > 0 ? [{ reporterId: { in: demoUserIds } }] : []),
      ...(demoInstitutionIds.length > 0
        ? [{ assignedInstitutionId: { in: demoInstitutionIds } }]
        : []),
    ];
    if (reportWhereOr.length > 0) {
      await tx.cityReport.deleteMany({ where: { OR: reportWhereOr } });
    }

    // 4. Delete demo directory & vertical entities
    if (demoServiceIds.length > 0) {
      await tx.service.deleteMany({ where: { id: { in: demoServiceIds } } });
    }
    if (demoProductIds.length > 0) {
      await tx.product.deleteMany({ where: { id: { in: demoProductIds } } });
    }
    await tx.property.deleteMany({
      where: {
        OR: [
          { isDemo: true },
          ...(demoBusinessIds.length > 0 ? [{ businessId: { in: demoBusinessIds } }] : []),
        ],
      },
    });
    if (demoRestaurantIds.length > 0) {
      await tx.restaurant.deleteMany({ where: { id: { in: demoRestaurantIds } } });
    }
    await tx.event.deleteMany({
      where: {
        OR: [
          { isDemo: true },
          ...(demoBusinessIds.length > 0 ? [{ businessId: { in: demoBusinessIds } }] : []),
        ],
      },
    });
    await tx.jobListing.deleteMany({
      where: {
        OR: [
          { isDemo: true },
          ...(demoBusinessIds.length > 0 ? [{ businessId: { in: demoBusinessIds } }] : []),
        ],
      },
    });
    await tx.publicAnnouncement.deleteMany({ where: { isDemo: true } });
    await tx.emergencyContact.deleteMany({ where: { isDemo: true } });

    if (demoInstitutionIds.length > 0) {
      await tx.governmentInstitution.deleteMany({ where: { id: { in: demoInstitutionIds } } });
    }
    if (demoDriverIds.length > 0) {
      await tx.driver.deleteMany({ where: { id: { in: demoDriverIds } } });
    }
    if (demoProviderIds.length > 0) {
      await tx.serviceProvider.deleteMany({ where: { id: { in: demoProviderIds } } });
    }
    if (demoBusinessIds.length > 0) {
      await tx.business.deleteMany({ where: { id: { in: demoBusinessIds } } });
    }
    if (demoUserIds.length > 0) {
      await tx.user.deleteMany({ where: { id: { in: demoUserIds } } });
    }
  });

  console.log('✅ All [DEMO] records and demo accounts permanently removed!');
  console.log('   Preserved: Juba City, 12 Neighbourhoods, 25 Categories + Subcategories, 6 Product Categories, and all real users/businesses.');
}

main()
  .catch((err) => {
    console.error('❌ Failed to purge demo records:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
