import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomBytes, randomUUID } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { Role, ContractEventType } from '../src/generated/prisma/enums';
import { hashPassword } from '../src/auth/password';

describe('Contracts multi-tenant (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  let regionalA: string;
  let regionalB: string;
  let contractA: string;
  let contractB: string;

  let auditorToken: string;
  let readOnlyToken: string;
  let adminToken: string;

  const regionalIds: string[] = [];
  const contractIds: string[] = [];
  const password = randomBytes(16).toString('hex');

  async function createUserAndLogin(
    role: Role,
    regionalId: string,
  ): Promise<string> {
    const email = `${randomUUID()}@example.test`;

    await prisma.user.create({
      data: {
        name: 'Test User',
        email,
        passwordHash: await hashPassword(password),
        role,
        regionalId,
      },
    });

    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password })
      .expect(200);

    return response.body.accessToken;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();

    prisma = app.get(PrismaService);

    const firstRegional = await prisma.regional.create({
      data: {
        code: `TEST-${randomUUID()}`,
        name: 'Test Regional A',
      },
    });

    regionalA = firstRegional.id;
    regionalIds.push(regionalA);

    const secondRegional = await prisma.regional.create({
      data: {
        code: `TEST-${randomUUID()}`,
        name: 'Test Regional B',
      },
    });

    regionalB = secondRegional.id;
    regionalIds.push(regionalB);

    const firstContract = await prisma.contract.create({
      data: {
        code: 'CTR-A-TEST',
        categoryCode: 'MAINTENANCE',
        regionalId: regionalA,
        originalStartDate: new Date('2026-01-01'),
        originalEndDate: new Date('2026-12-31'),
        initialCeiling: '100000.00',
      },
    });

    contractA = firstContract.id;
    contractIds.push(contractA);

    const secondContract = await prisma.contract.create({
      data: {
        code: 'CTR-B-TEST',
        categoryCode: 'LOGISTICS',
        regionalId: regionalB,
        originalStartDate: new Date('2026-01-01'),
        originalEndDate: new Date('2026-12-31'),
        initialCeiling: '250000.00',
      },
    });

    contractB = secondContract.id;
    contractIds.push(contractB);

    await prisma.contractEvent.create({
      data: {
        contractId: contractA,
        type: ContractEventType.ORIGINAL,
        effectiveDate: new Date('2026-01-01'),
        description: 'Original contract',
      },
    });

    await prisma.contractItemPrice.createMany({
      data: [
        {
          contractId: contractA,
          itemCode: 'ITEM-001',
          unitPrice: '100.0000',
          validFrom: new Date('2026-01-01'),
          validTo: null,
        },
        {
          contractId: contractA,
          itemCode: 'ITEM-001',
          unitPrice: '120.0000',
          validFrom: new Date('2026-03-01'),
          validTo: null,
        },
      ],
    });

    await prisma.invoiceMovement.createMany({
      data: [
        {
          contractId: contractA,
          documentNumber: 'MIRO-TEST-001',
          bulletinRef: 'BOL-TEST-001',
          movementType: 'INVOICE',
          issueDate: new Date('2026-02-25'),
          quantity: '100.0000',
          unitPrice: '100.0000',
          totalAmount: '10000.00',
        },
        {
          contractId: contractA,
          documentNumber: 'MIRO-TEST-002',
          bulletinRef: 'BOL-TEST-001',
          movementType: 'REVERSAL',
          issueDate: new Date('2026-04-30'),
          quantity: '10.0000',
          unitPrice: '100.0000',
          totalAmount: '1000.00',
        },
      ],
    });

    auditorToken = await createUserAndLogin(Role.AUDITOR, regionalA);

    readOnlyToken = await createUserAndLogin(Role.READ_ONLY, regionalB);

    adminToken = await createUserAndLogin(Role.ADMIN, regionalA);
  }, 15000);

  afterAll(async () => {
    try {
      if (prisma) {
        await prisma.auditException.deleteMany({
          where: { contractId: { in: contractIds } },
        });

        await prisma.document.deleteMany({
          where: { contractId: { in: contractIds } },
        });

        await prisma.invoiceMovement.deleteMany({
          where: { contractId: { in: contractIds } },
        });

        await prisma.contractItemPrice.deleteMany({
          where: { contractId: { in: contractIds } },
        });

        await prisma.contractEvent.deleteMany({
          where: { contractId: { in: contractIds } },
        });

        await prisma.contract.deleteMany({
          where: { id: { in: contractIds } },
        });

        await prisma.user.deleteMany({
          where: { regionalId: { in: regionalIds } },
        });

        await prisma.regional.deleteMany({
          where: { id: { in: regionalIds } },
        });
      }
    } finally {
      await app?.close();
    }
  });

  it('should list only contracts from the authenticated regional', async () => {
    const response = await request(app.getHttpServer())
      .get('/contracts')
      .set('Authorization', `Bearer ${auditorToken}`)
      .expect(200);

    expect(response.body.data).toEqual([
      expect.objectContaining({ id: contractA }),
    ]);

    expect(response.body.pagination.total).toBe(1);
  });

  it('should allow read-only users to read their regional contracts', async () => {
    const response = await request(app.getHttpServer())
      .get('/contracts')
      .set('Authorization', `Bearer ${readOnlyToken}`)
      .expect(200);

    expect(response.body.data).toEqual([
      expect.objectContaining({ id: contractB }),
    ]);
  });

  it('should allow access to a contract from the same regional', async () => {
    await request(app.getHttpServer())
      .get(`/contracts/${contractA}`)
      .set('Authorization', `Bearer ${auditorToken}`)
      .expect(200);
  });

  it('should prevent access to a contract from another regional', async () => {
    await request(app.getHttpServer())
      .get(`/contracts/${contractB}`)
      .set('Authorization', `Bearer ${auditorToken}`)
      .expect(404);
  });

  it('should prevent administrators from accessing another regional', async () => {
    await request(app.getHttpServer())
      .get(`/contracts/${contractB}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404);
  });

  it('should return the timeline of an authorized contract', async () => {
    const response = await request(app.getHttpServer())
      .get(`/contracts/${contractA}/timeline`)
      .set('Authorization', `Bearer ${auditorToken}`)
      .expect(200);

    expect(response.body.events).toHaveLength(1);

    expect(response.body.events[0].type).toBe(ContractEventType.ORIGINAL);
  });

  it('should prevent access to another regional timeline', async () => {
    await request(app.getHttpServer())
      .get(`/contracts/${contractB}/timeline`)
      .set('Authorization', `Bearer ${auditorToken}`)
      .expect(404);
  });

  it('should reject regional overrides in query parameters', async () => {
    await request(app.getHttpServer())
      .get(`/contracts?regionalId=${regionalB}`)
      .set('Authorization', `Bearer ${auditorToken}`)
      .expect(400);
  });

  it('should reject unauthenticated requests', async () => {
    await request(app.getHttpServer()).get('/contracts').expect(401);
  });
  it('should resolve contract validity by competence date', async () => {
    const response = await request(app.getHttpServer())
      .get(`/contracts/${contractA}/timeline`)
      .query({ competenceDate: '2000-01-01' })
      .set('Authorization', `Bearer ${auditorToken}`)
      .expect(200);

    expect(response.body.snapshot).toMatchObject({
      competenceDate: '2000-01-01',
      status: 'BEFORE_START',
      serviceAllowed: false,
    });
  });

  it('should reject an invalid competence date', async () => {
    await request(app.getHttpServer())
      .get(`/contracts/${contractA}/timeline`)
      .query({ competenceDate: '2026-02-30' })
      .set('Authorization', `Bearer ${auditorToken}`)
      .expect(400);
  });

  it('should preserve regional isolation in temporal queries', async () => {
    await request(app.getHttpServer())
      .get(`/contracts/${contractB}/timeline`)
      .query({ competenceDate: '2026-05-15' })
      .set('Authorization', `Bearer ${auditorToken}`)
      .expect(404);
  });

  it('should return the regional contract financial snapshot', async () => {
    const response = await request(app.getHttpServer())
      .get(`/contracts/${contractA}/financial`)
      .query({ asOfDate: '2026-12-31' })
      .set('Authorization', `Bearer ${auditorToken}`)
      .expect(200);

    expect(response.body).toMatchObject({
      effectiveCeiling: '100000.00',
      grossInvoiced: '10000.00',
      reversals: '1000.00',
      netInvoiced: '9000.00',
      remainingBalance: '91000.00',
      insufficientBalance: false,
    });
  });

  it('should exclude future invoice movements', async () => {
    const response = await request(app.getHttpServer())
      .get(`/contracts/${contractA}/financial`)
      .query({ asOfDate: '2026-02-24' })
      .set('Authorization', `Bearer ${auditorToken}`)
      .expect(200);

    expect(response.body.netInvoiced).toBe('0.00');
  });

  it.each([
    ['2026-02-15', '100.0000'],
    ['2026-04-15', '120.0000'],
  ])('should resolve unit price on %s', async (date, expectedPrice) => {
    const response = await request(app.getHttpServer())
      .get(`/contracts/${contractA}/unit-price`)
      .query({
        itemCode: 'ITEM-001',
        serviceDate: date,
      })
      .set('Authorization', `Bearer ${auditorToken}`)
      .expect(200);

    expect(response.body.status).toBe('RESOLVED');
    expect(response.body.unitPrice).toBe(expectedPrice);
  });

  it('should identify a missing unit price', async () => {
    const response = await request(app.getHttpServer())
      .get(`/contracts/${contractA}/unit-price`)
      .query({
        itemCode: 'ITEM-NOT-FOUND',
        serviceDate: '2026-04-15',
      })
      .set('Authorization', `Bearer ${auditorToken}`)
      .expect(200);

    expect(response.body.status).toBe('NOT_FOUND');
  });

  it('should prevent access to another regional financial snapshot', async () => {
    await request(app.getHttpServer())
      .get(`/contracts/${contractB}/financial`)
      .query({ asOfDate: '2026-12-31' })
      .set('Authorization', `Bearer ${auditorToken}`)
      .expect(404);
  });

  it('should prevent access to another regional unit price', async () => {
    await request(app.getHttpServer())
      .get(`/contracts/${contractB}/unit-price`)
      .query({
        itemCode: 'ITEM-001',
        serviceDate: '2026-04-15',
      })
      .set('Authorization', `Bearer ${auditorToken}`)
      .expect(404);
  });

  it('should reject an invalid financial reference date', async () => {
    await request(app.getHttpServer())
      .get(`/contracts/${contractA}/financial`)
      .query({ asOfDate: '2026-02-30' })
      .set('Authorization', `Bearer ${auditorToken}`)
      .expect(400);
  });

  async function withMockAi<T>(run: () => Promise<T>) {
    const provider = process.env.AI_PROVIDER;
    const latency = process.env.AI_MOCK_LATENCY_MS;

    process.env.AI_PROVIDER = 'mock';
    process.env.AI_MOCK_LATENCY_MS = '0';

    try {
      return await run();
    } finally {
      if (provider === undefined) {
        delete process.env.AI_PROVIDER;
      } else {
        process.env.AI_PROVIDER = provider;
      }

      if (latency === undefined) {
        delete process.env.AI_MOCK_LATENCY_MS;
      } else {
        process.env.AI_MOCK_LATENCY_MS = latency;
      }
    }
  }

  function parseSse(text: string) {
    return text
      .trim()
      .split('\n\n')
      .map((block) => {
        const [event, data] = block.split('\n');

        return {
          event: event.slice(7),
          data: JSON.parse(data.slice(6)),
        };
      });
  }

  it('should stream a grounded contract answer', async () => {
    const document = await prisma.document.create({
      data: {
        contractId: contractA,
        sourceId: randomUUID(),
        type: 'ORIGINAL_CONTRACT',
        fileName: 'contract-a.pdf',
        contentText: 'Cláusula de teste da regional A.',
        uploadedAt: new Date('2026-01-01'),
      },
    });

    await prisma.document.create({
      data: {
        contractId: contractB,
        sourceId: randomUUID(),
        type: 'ORIGINAL_CONTRACT',
        fileName: 'contract-b.pdf',
        contentText: 'Documento exclusivo da regional B.',
        uploadedAt: new Date('2026-01-01'),
      },
    });

    const response = await withMockAi(() =>
      request(app.getHttpServer())
        .post(`/contracts/${contractA}/ask`)
        .set('Authorization', `Bearer ${auditorToken}`)
        .send({
          purpose: 'QA',
          question: 'Qual é o saldo contratual?',
          asOfDate: '2026-12-31',
        })
        .expect('Content-Type', /text\/event-stream/)
        .expect(200),
    );

    const events = parseSse(response.text);

    expect(events[0].event).toBe('status');

    const result = events.find((event) => event.event === 'result');

    expect(result?.data).toMatchObject({
      provider: 'mock',
      requiresHumanReview: true,
      citations: [
        {
          documentId: document.id,
          quote: 'Cláusula de teste da regional A.',
        },
      ],
    });

    const streamedText = events
      .filter((event) => event.event === 'chunk')
      .map((event) => event.data.text)
      .join('');

    expect(streamedText).toBe(result?.data.answer);
    expect(response.text).not.toContain('Documento exclusivo da regional B.');
  });

  it('should generate a notification draft for an audit exception', async () => {
    const exception = await prisma.auditException.create({
      data: {
        contractId: contractA,
        type: 'UNIT_PRICE_DIVERGENCE',
        severity: 'HIGH',
        title: 'Test price divergence',
        description: 'Test exception for notification generation',
        expectedAmount: '24000.00',
        chargedAmount: '26000.00',
        differenceAmount: '2000.00',
      },
    });

    const response = await withMockAi(() =>
      request(app.getHttpServer())
        .post(`/contracts/${contractA}/ask`)
        .set('Authorization', `Bearer ${auditorToken}`)
        .send({
          purpose: 'NOTIFICATION',
          exceptionId: exception.id,
          question: 'Gere uma minuta de notificação.',
        })
        .expect(200),
    );

    const result = parseSse(response.text).find(
      (event) => event.event === 'result',
    );

    expect(result?.data.notificationDraft).toContain('2000.00');
    expect(result?.data.requiresHumanReview).toBe(true);
  });

  it('should prevent AI requests for another regional contract', async () => {
    await request(app.getHttpServer())
      .post(`/contracts/${contractB}/ask`)
      .set('Authorization', `Bearer ${auditorToken}`)
      .send({ question: 'Qual é o saldo?' })
      .expect(404);
  });

  it('should reject unauthenticated AI requests', async () => {
    await request(app.getHttpServer())
      .post(`/contracts/${contractA}/ask`)
      .send({ question: 'Qual é o saldo?' })
      .expect(401);
  });

  it('should reject an empty AI question', async () => {
    await request(app.getHttpServer())
      .post(`/contracts/${contractA}/ask`)
      .set('Authorization', `Bearer ${auditorToken}`)
      .send({ question: '' })
      .expect(400);
  });

  it('should require an exception for notification generation', async () => {
    await request(app.getHttpServer())
      .post(`/contracts/${contractA}/ask`)
      .set('Authorization', `Bearer ${auditorToken}`)
      .send({
        purpose: 'NOTIFICATION',
        question: 'Gere uma minuta.',
      })
      .expect(400);
  });
});
