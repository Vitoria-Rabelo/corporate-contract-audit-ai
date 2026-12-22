import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';

async function main(): Promise<void> {
  const host = process.env.POSTGRES_HOST ?? '127.0.0.1';

  if (
    process.env.NODE_ENV === 'production' ||
    process.env.DATABASE_URL ||
    !['localhost', '127.0.0.1', '::1'].includes(host)
  ) {
    throw new Error('Playwright fixtures require a local development database');
  }

  const prisma = new PrismaService();

  try {
    await prisma.$connect();

    const action = process.argv[2];

    if (action === 'create') {
      const contract = await prisma.contract.findFirstOrThrow({
        where: {
          code: 'CTR-NE-001',
          regional: {
            code: 'NE',
          },
        },
      });

      const exception = await prisma.auditException.create({
        data: {
          contractId: contract.id,
          sourceKey: `PLAYWRIGHT:${randomUUID()}`,
          type: 'UNIT_PRICE_DIVERGENCE',
          status: 'PENDING',
          severity: 'HIGH',
          title: 'Playwright test exception',
          description: 'Temporary exception for interface validation',
          competenceDate: new Date('2026-04-15'),
          expectedAmount: '24000.00',
          chargedAmount: '26000.00',
          differenceAmount: '2000.00',
        },
      });

      console.log(exception.id);
      return;
    }

    if (action === 'delete') {
      const id = process.argv[3];

      if (!id) {
        throw new Error('Missing fixture ID');
      }

      const deleted = await prisma.auditException.deleteMany({
        where: {
          id,
          sourceKey: {
            startsWith: 'PLAYWRIGHT:',
          },
          status: 'PENDING',
          decisions: {
            none: {},
          },
        },
      });

      if (deleted.count !== 1) {
        throw new Error('Fixture could not be safely removed');
      }

      return;
    }

    throw new Error('Invalid fixture action');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
