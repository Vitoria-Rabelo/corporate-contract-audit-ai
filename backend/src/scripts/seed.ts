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

    await prisma.contractItemPrice.createMany({
      data: [
        {
          id: '00000000-0000-4000-8000-000000000201',
          contractId: demoContract.id,
          itemCode: 'ITEM-001',
          unitPrice: '100.0000',
          validFrom: new Date('2026-01-01'),
          validTo: null,
        },
        {
          id: '00000000-0000-4000-8000-000000000202',
          contractId: demoContract.id,
          itemCode: 'ITEM-001',
          unitPrice: '120.0000',
          validFrom: new Date('2026-03-01'),
          validTo: null,
        },
      ],
      skipDuplicates: true,
    });

    await prisma.measurement.createMany({
      data: [
        {
          id: '00000000-0000-4000-8000-000000000301',
          contractId: demoContract.id,
          bulletinId: 'BOL-NE-001',
          itemCode: 'ITEM-001',
          serviceDate: new Date('2026-02-15'),
          approvedAt: new Date('2026-02-20'),
          quantity: '100.0000',
          slaAchieved: '100.00',
        },
        {
          id: '00000000-0000-4000-8000-000000000302',
          contractId: demoContract.id,
          bulletinId: 'BOL-NE-002',
          itemCode: 'ITEM-001',
          serviceDate: new Date('2026-04-15'),
          approvedAt: new Date('2026-04-20'),
          quantity: '200.0000',
          slaAchieved: '100.00',
        },
      ],
      skipDuplicates: true,
    });

    await prisma.invoiceMovement.createMany({
      data: [
        {
          id: '00000000-0000-4000-8000-000000000401',
          contractId: demoContract.id,
          documentNumber: 'MIRO-NE-001',
          bulletinRef: 'BOL-NE-001',
          movementType: 'INVOICE',
          issueDate: new Date('2026-02-25'),
          quantity: '100.0000',
          unitPrice: '100.0000',
          totalAmount: '10000.00',
        },
        {
          id: '00000000-0000-4000-8000-000000000402',
          contractId: demoContract.id,
          documentNumber: 'MIRO-NE-002',
          bulletinRef: 'BOL-NE-002',
          movementType: 'INVOICE',
          issueDate: new Date('2026-04-25'),
          quantity: '200.0000',
          unitPrice: '130.0000',
          totalAmount: '26000.00',
        },
        {
          id: '00000000-0000-4000-8000-000000000403',
          contractId: demoContract.id,
          documentNumber: 'MIRO-NE-003',
          bulletinRef: 'BOL-NE-001',
          movementType: 'REVERSAL',
          issueDate: new Date('2026-04-30'),
          quantity: '10.0000',
          unitPrice: '100.0000',
          totalAmount: '1000.00',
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

