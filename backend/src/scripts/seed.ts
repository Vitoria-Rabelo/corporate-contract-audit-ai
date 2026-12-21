import { PrismaService } from '../prisma/prisma.service';
import { Role } from '../generated/prisma/enums';
import { hashPassword } from '../auth/password';
import { requiredEnv } from '../config/env.config';

async function main(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Demo seed is not allowed in production');
  }

  const prisma = new PrismaService();
  const password = requiredEnv('DEMO_PASSWORD');

  try {
    await prisma.$connect();

    const northeast = await prisma.regional.upsert({
      where: { code: 'NE' },
      update: { name: 'Regional Nordeste' },
      create: {
        code: 'NE',
        name: 'Regional Nordeste',
      },
    });

    const southeast = await prisma.regional.upsert({
      where: { code: 'SE' },
      update: { name: 'Regional Sudeste' },
      create: {
        code: 'SE',
        name: 'Regional Sudeste',
      },
    });

    const users = [
      {
        name: 'Administrator NE',
        email: 'admin.ne@example.test',
        role: Role.ADMIN,
        regionalId: northeast.id,
      },
      {
        name: 'Auditor NE',
        email: 'auditor.ne@example.test',
        role: Role.AUDITOR,
        regionalId: northeast.id,
      },
      {
        name: 'Read Only NE',
        email: 'readonly.ne@example.test',
        role: Role.READ_ONLY,
        regionalId: northeast.id,
      },
      {
        name: 'Auditor SE',
        email: 'auditor.se@example.test',
        role: Role.AUDITOR,
        regionalId: southeast.id,
      },
    ];

    for (const user of users) {
      const passwordHash = await hashPassword(password);

      await prisma.user.upsert({
        where: { email: user.email },
        update: {
          ...user,
          passwordHash,
          isActive: true,
        },
        create: {
          ...user,
          passwordHash,
          isActive: true,
        },
      });
    }

    console.log('Demo seed completed successfully');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});