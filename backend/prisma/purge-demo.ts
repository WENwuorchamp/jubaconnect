import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const confirmed = process.argv.includes('--confirm');

  const counts = {
    demoServices: await prisma.service.count({ where: { isDemo: true } }),
    demoBusinesses: await prisma.business.count({ where: { isDemo: true } }),
    demoProviders: await prisma.serviceProvider.count({ where: { isDemo: true } }),
    demoDrivers: await prisma.driver.count({ where: { isDemo: true } }),
    demoProducts: await prisma.product.count({ where: { isDemo: true } }),
    demoProperties: await prisma.property.count({ where: { isDemo: true } }),
    demoRestaurants: await prisma.restaurant.count({ where: { isDemo: true } }),
    demoEvents: await prisma.event.count({ where: { isDemo: true } }),
    demoJobs: await prisma.jobListing.count({ where: { isDemo: true } }),
    demoAnnouncements: await prisma.publicAnnouncement.count({ where: { isDemo: true } }),
    demoEmergencyContacts: await prisma.emergencyContact.count({ where: { isDemo: true } }),
    demoInstitutions: await prisma.governmentInstitution.count({ where: { isDemo: true } }),
    demoUsers: await prisma.user.count({ where: { email: { endsWith: '@demo.jubaconnect.local' } } }),
  };

  console.log('📊 Demo records currently in database:', counts);

  if (!confirmed) {
    console.log('\n⚠️  Dry run only — no records were deleted.');
    console.log('   To permanently remove ONLY demo records (keeping real users, businesses, and all 25 categories):');
    console.log('   npm run db:purge-demo\n');
    return;
  }

  console.log('\n🧹 Purging all [DEMO] records while preserving real data & city structure...');

  await prisma.service.deleteMany({ where: { isDemo: true } });
  await prisma.product.deleteMany({ where: { isDemo: true } });
  await prisma.property.deleteMany({ where: { isDemo: true } });
  await prisma.restaurant.deleteMany({ where: { isDemo: true } });
  await prisma.event.deleteMany({ where: { isDemo: true } });
  await prisma.jobListing.deleteMany({ where: { isDemo: true } });
  await prisma.publicAnnouncement.deleteMany({ where: { isDemo: true } });
  await prisma.emergencyContact.deleteMany({ where: { isDemo: true } });
  await prisma.governmentInstitution.deleteMany({ where: { isDemo: true } });
  await prisma.driver.deleteMany({ where: { isDemo: true } });
  await prisma.serviceProvider.deleteMany({ where: { isDemo: true } });
  await prisma.business.deleteMany({ where: { isDemo: true } });
  await prisma.user.deleteMany({ where: { email: { endsWith: '@demo.jubaconnect.local' } } });

  console.log('✅ All [DEMO] records removed! Your JubaConnect database is now clean for real Juba data.');
}

main()
  .catch((err) => {
    console.error('❌ Failed to purge demo records:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
