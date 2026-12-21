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

    const contracts = [
      {
        code: 'CTR-NE-001',
        categoryCode: 'INDUSTRIAL_MAINTENANCE',
        regionalId: northeast.id,
        originalStartDate: new Date('2026-01-01'),
        originalEndDate: new Date('2026-12-31'),
        initialCeiling: '100000.00',
      },
      {
        code: 'CTR-SE-001',
        categoryCode: 'LOGISTICS',
        regionalId: southeast.id,
        originalStartDate: new Date('2026-01-01'),
        originalEndDate: new Date('2026-12-31'),
        initialCeiling: '250000.00',
      },
    ];

    for (const contract of contracts) {
      await prisma.contract.upsert({
        where: {
          regionalId_code: {
            regionalId: contract.regionalId,
            code: contract.code,
          },
        },
        update: contract,
        create: contract,
      });
    }
    const demoContract = await prisma.contract.findUniqueOrThrow({
      where: {
        regionalId_code: {
          regionalId: northeast.id,
          code: 'CTR-NE-001',
        },
      },
    });

    await prisma.contractEvent.createMany({
      data: [
        {
          id: '00000000-0000-4000-8000-000000000101',
          contractId: demoContract.id,
          type: 'ORIGINAL',
          effectiveDate: new Date('2026-01-01'),
          description: 'Original contract',
        },
        {
          id: '00000000-0000-4000-8000-000000000102',
          contractId: demoContract.id,
          type: 'PRICE_ADJUSTMENT',
          effectiveDate: new Date('2026-03-01'),
          description: 'Contractual price adjustment',
        },
        {
          id: '00000000-0000-4000-8000-000000000103',
          contractId: demoContract.id,
          type: 'SUSPENSION',
          effectiveDate: new Date('2026-05-01'),
          suspensionEndDate: new Date('2026-06-30'),
          description: 'Temporary service suspension',
        },
        {
          id: '00000000-0000-4000-8000-000000000104',
          contractId: demoContract.id,
          type: 'RESUMPTION',
          effectiveDate: new Date('2026-07-01'),
          description: 'Service resumption',
        },
        {
          id: '00000000-0000-4000-8000-000000000105',
          contractId: demoContract.id,
          type: 'FINANCIAL_AMENDMENT',
          effectiveDate: new Date('2026-09-01'),
          ceilingDelta: '25000.00',
          description: 'Financial amendment',
        },
        {
          id: '00000000-0000-4000-8000-000000000106',
          contractId: demoContract.id,
          type: 'EXTENSION',
          effectiveDate: new Date('2026-11-01'),
          newEndDate: new Date('2027-06-30'),
          description: 'Contract extension',
        },
        {
          id: '00000000-0000-4000-8000-000000000107',
          contractId: demoContract.id,
          type: 'EARLY_TERMINATION',
          effectiveDate: new Date('2027-03-01'),
          description: 'Early contract termination',
        },
      ],
      skipDuplicates: true,
    });

    console.log('Demo seed completed successfully');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
