import readline from 'readline';
import { AccountStatus, PrismaClient, RoleType } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

function ask(question: string): Promise<string> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

async function main() {
  let email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  let password = (process.env.ADMIN_PASSWORD || '').trim();
  let firstName = (process.env.ADMIN_FIRST_NAME || '').trim();
  let lastName = (process.env.ADMIN_LAST_NAME || '').trim();

  if (!email) {
    console.log('\n🛡️  JubaConnect Administrator Setup');
    console.log('   Creates a new Admin account or promotes an existing user/Gmail to ADMIN.\n');
    email = (await ask('Admin Email (e.g. miadingwuor331@gmail.com): ')).toLowerCase();
  }

  if (!email || !email.includes('@')) {
    console.error('❌ A valid email address is required.');
    process.exit(1);
  }

  if (!password) {
    password = await ask('Admin Password (min 8 chars, include uppercase + number): ');
  }

  if (!password || password.length < 8) {
    console.error('❌ Admin password must be at least 8 characters long.');
    process.exit(1);
  }

  if (!firstName) {
    firstName = process.env.ADMIN_EMAIL ? 'JubaConnect' : (await ask('First Name [JubaConnect]: ')) || 'JubaConnect';
  }
  if (!lastName) {
    lastName = process.env.ADMIN_EMAIL ? 'Administrator' : (await ask('Last Name [Administrator]: ')) || 'Administrator';
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const existing = await prisma.user.findUnique({ where: { email } });

  const adminUser = await prisma.$transaction(async (tx) => {
    if (existing) {
      const updated = await tx.user.update({
        where: { id: existing.id },
        data: {
          passwordHash,
          primaryRole: RoleType.ADMIN,
          status: AccountStatus.ACTIVE,
          emailVerified: true,
          emailVerifiedAt: existing.emailVerifiedAt ?? new Date(),
        },
      });

      await tx.userRole.upsert({
        where: { userId_role: { userId: updated.id, role: RoleType.ADMIN } },
        update: {},
        create: { userId: updated.id, role: RoleType.ADMIN },
      });

      await tx.userProfile.upsert({
        where: { userId: updated.id },
        update: {},
        create: {
          userId: updated.id,
          firstName,
          lastName,
          displayName: `${firstName} ${lastName}`.trim(),
          neighbourhoodName: 'Juba Town',
        },
      });

      return updated;
    }

    return tx.user.create({
      data: {
        email,
        passwordHash,
        primaryRole: RoleType.ADMIN,
        status: AccountStatus.ACTIVE,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        roles: { create: [{ role: RoleType.ADMIN }] },
        profile: {
          create: {
            firstName,
            lastName,
            displayName: `${firstName} ${lastName}`.trim(),
            neighbourhoodName: 'Juba Town',
          },
        },
      },
    });
  });

  await prisma.auditLog.create({
    data: {
      actorUserId: adminUser.id,
      action: existing ? 'ADMIN_PROMOTED_CLI' : 'ADMIN_CREATED_CLI',
      entityType: 'User',
      entityId: adminUser.id,
      metadata: { email },
    },
  });

  console.log('\n✅ JubaConnect Administrator account is ready!');
  console.log(`   Action:     ${existing ? 'Promoted existing account & updated password' : 'Created new Admin account'}`);
  console.log(`   Email:      ${email}`);
  console.log(`   Role:       ADMIN (Full Platform Control)`);
  console.log('   Login URL:  http://localhost:3000/admin/login');
  console.log('   Dashboard:  http://localhost:3000/dashboard');
  console.log('   Tip:        You can sign in with Email + Password OR "Continue with Google (Gmail)"!\n');
}

main()
  .catch((err) => {
    console.error('❌ Admin setup failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
