import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID, randomBytes } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { Role } from '../src/generated/prisma/enums';
import { hashPassword } from '../src/auth/password';

describe('Audit exceptions (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let contractA: string;
  let contractB: string;
  let regionalA: string;
  let regionalB: string;
  let auditorToken: string;
  let readOnlyToken: string;
  let exceptionA: string;
  let exceptionB: string;

  const regionalIds: string[] = [];
  const contractIds: string[] = [];
  const password = randomBytes(16).toString('hex');

  async function login(role: Role, regionalId: string) {
    const email = `${randomUUID()}@example.test`;

    await prisma.user.create({
      data: {
        name: 'Audit Test User',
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

    return response.body.accessToken as string;
  }

  async function createContract(regionalId: string) {
    const contract = await prisma.contract.create({
      data: {
        code: `AUDIT-${randomUUID()}`,
        categoryCode: 'MAINTENANCE',
        regionalId,
        originalStartDate: new Date('2026-01-01'),
        originalEndDate: new Date('2026-12-31'),
        initialCeiling: '100000.00',
      },
    });

    contractIds.push(contract.id);

    const bulletinId = `BOL-${randomUUID()}`;

    await prisma.contractItemPrice.create({
      data: {
        contractId: contract.id,
        itemCode: 'ITEM-001',
        unitPrice: '120.0000',
        validFrom: new Date('2026-01-01'),
      },
    });

    await prisma.measurement.create({
      data: {
        contractId: contract.id,
        bulletinId,
        itemCode: 'ITEM-001',
        serviceDate: new Date('2026-04-15'),
        approvedAt: new Date('2026-04-20'),
        quantity: '200.0000',
        slaAchieved: '100.00',
      },
    });

    await prisma.invoiceMovement.create({
      data: {
        contractId: contract.id,
        documentNumber: `MIRO-${randomUUID()}`,
        bulletinRef: bulletinId,
        movementType: 'INVOICE',
        issueDate: new Date('2026-04-25'),
        quantity: '200.0000',
        unitPrice: '130.0000',
        totalAmount: '26000.00',
      },
    });

    return contract.id;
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
        name: 'Audit Regional A',
      },
    });

    regionalA = firstRegional.id;
    regionalIds.push(regionalA);

    const secondRegional = await prisma.regional.create({
      data: {
        code: `TEST-${randomUUID()}`,
        name: 'Audit Regional B',
      },
    });

    regionalB = secondRegional.id;
    regionalIds.push(regionalB);

    contractA = await createContract(regionalA);
    contractB = await createContract(regionalB);

    auditorToken = await login(Role.AUDITOR, regionalA);
    readOnlyToken = await login(Role.READ_ONLY, regionalA);
    const regionalBToken = await login(Role.AUDITOR, regionalB);

    await request(app.getHttpServer())
      .post(`/audit-exceptions/contracts/${contractA}/generate`)
      .set('Authorization', `Bearer ${auditorToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .post(`/audit-exceptions/contracts/${contractB}/generate`)
      .set('Authorization', `Bearer ${regionalBToken}`)
      .expect(200);

    const firstException = await prisma.auditException.findFirstOrThrow({
      where: { contractId: contractA },
    });

    const secondException = await prisma.auditException.findFirstOrThrow({
      where: { contractId: contractB },
    });

    exceptionA = firstException.id;
    exceptionB = secondException.id;
  }, 20000);

  afterAll(async () => {
    try {
      if (prisma) {
        await prisma.auditDecision.deleteMany({
          where: {
            auditException: {
              contractId: { in: contractIds },
            },
          },
        });

        await prisma.auditException.deleteMany({
          where: { contractId: { in: contractIds } },
        });

        await prisma.invoiceMovement.deleteMany({
          where: { contractId: { in: contractIds } },
        });

        await prisma.measurement.deleteMany({
          where: { contractId: { in: contractIds } },
        });

        await prisma.contractItemPrice.deleteMany({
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

  it('should generate an audit exception with deterministic evidence', async () => {
    const response = await request(app.getHttpServer())
      .get(`/audit-exceptions/${exceptionA}`)
      .set('Authorization', `Bearer ${auditorToken}`)
      .expect(200);

    expect(response.body).toMatchObject({
      type: 'UNIT_PRICE_DIVERGENCE',
      status: 'PENDING',
      expectedAmount: '24000',
      chargedAmount: '26000',
      differenceAmount: '2000',
    });
  });

  it('should prevent duplicate exceptions on repeated generation', async () => {
    const response = await request(app.getHttpServer())
      .post(`/audit-exceptions/contracts/${contractA}/generate`)
      .set('Authorization', `Bearer ${auditorToken}`)
      .expect(200);

    expect(response.body.created).toBe(0);
    expect(response.body.alreadyExists).toBe(1);
  });

  it('should prevent duplicate exceptions under concurrent generation', async () => {
    const concurrentContract = await createContract(regionalA);

    const responses = await Promise.all([
      request(app.getHttpServer())
        .post(`/audit-exceptions/contracts/${concurrentContract}/generate`)
        .set('Authorization', `Bearer ${auditorToken}`)
        .expect(200),

      request(app.getHttpServer())
        .post(`/audit-exceptions/contracts/${concurrentContract}/generate`)
        .set('Authorization', `Bearer ${auditorToken}`)
        .expect(200),
    ]);

    const created = responses.reduce(
      (total, response) => total + response.body.created,
      0,
    );

    expect(created).toBe(1);

    const count = await prisma.auditException.count({
      where: { contractId: concurrentContract },
    });

    expect(count).toBe(1);
  });

  it('should list only exceptions from the authenticated regional', async () => {
    const response = await request(app.getHttpServer())
      .get('/audit-exceptions')
      .set('Authorization', `Bearer ${auditorToken}`)
      .expect(200);

    expect(response.body.data).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: exceptionA })]),
    );

    expect(response.body.data).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ id: exceptionB })]),
    );
  });

  it('should allow read-only users to consult exceptions', async () => {
    await request(app.getHttpServer())
      .get(`/audit-exceptions/${exceptionA}`)
      .set('Authorization', `Bearer ${readOnlyToken}`)
      .expect(200);
  });

  it('should prevent read-only users from generating exceptions', async () => {
    await request(app.getHttpServer())
      .post(`/audit-exceptions/contracts/${contractA}/generate`)
      .set('Authorization', `Bearer ${readOnlyToken}`)
      .expect(403);
  });

  it('should prevent generation for another regional contract', async () => {
    await request(app.getHttpServer())
      .post(`/audit-exceptions/contracts/${contractB}/generate`)
      .set('Authorization', `Bearer ${auditorToken}`)
      .expect(404);
  });

  it('should prevent access to another regional exception', async () => {
    await request(app.getHttpServer())
      .get(`/audit-exceptions/${exceptionB}`)
      .set('Authorization', `Bearer ${auditorToken}`)
      .expect(404);
  });

  it('should reject unauthenticated requests', async () => {
    await request(app.getHttpServer()).get('/audit-exceptions').expect(401);
  });

  async function createPendingException() {
    const contractId = await createContract(regionalA);

    await request(app.getHttpServer())
      .post(`/audit-exceptions/contracts/${contractId}/generate`)
      .set('Authorization', `Bearer ${auditorToken}`)
      .expect(200);

    return prisma.auditException.findFirstOrThrow({
      where: { contractId },
    });
  }

  it('should confirm an exception and preserve its decision history', async () => {
    const exception = await createPendingException();

    const profile = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${auditorToken}`)
      .expect(200);

    const response = await request(app.getHttpServer())
      .post(`/audit-exceptions/${exception.id}/decisions`)
      .set('Authorization', `Bearer ${auditorToken}`)
      .send({ decision: 'CONFIRM' })
      .expect(201);

    expect(response.body.status).toBe('CONFIRMED');
    expect(response.body.decision.userId).toBe(profile.body.id);

    const saved = await prisma.auditException.findUniqueOrThrow({
      where: { id: exception.id },
      include: { decisions: true },
    });

    expect(saved.status).toBe('CONFIRMED');
    expect(saved.decisions).toHaveLength(1);

    await request(app.getHttpServer())
      .post(`/audit-exceptions/${exception.id}/decisions`)
      .set('Authorization', `Bearer ${auditorToken}`)
      .send({ decision: 'CONFIRM' })
      .expect(409);
  });

  it('should reject an exception with structured feedback', async () => {
    const exception = await createPendingException();

    const response = await request(app.getHttpServer())
      .post(`/audit-exceptions/${exception.id}/decisions`)
      .set('Authorization', `Bearer ${auditorToken}`)
      .send({
        decision: 'REJECT',
        reason: 'FALSE_POSITIVE',
        feedback: 'Contractual evidence was reviewed.',
      })
      .expect(201);

    expect(response.body.status).toBe('REJECTED');
    expect(response.body.decision.reason).toBe('FALSE_POSITIVE');
    expect(response.body.decision.feedback).toBe(
      'Contractual evidence was reviewed.',
    );

    await request(app.getHttpServer())
      .post(`/audit-exceptions/contracts/${exception.contractId}/generate`)
      .set('Authorization', `Bearer ${auditorToken}`)
      .expect(200);

    const saved = await prisma.auditException.findUniqueOrThrow({
      where: { id: exception.id },
      include: { decisions: true },
    });

    expect(saved.status).toBe('REJECTED');
    expect(saved.decisions).toHaveLength(1);
  });

  it('should reject a decision without a rejection reason', async () => {
    const exception = await createPendingException();

    await request(app.getHttpServer())
      .post(`/audit-exceptions/${exception.id}/decisions`)
      .set('Authorization', `Bearer ${auditorToken}`)
      .send({ decision: 'REJECT' })
      .expect(400);
  });

  it('should require feedback for the OTHER rejection reason', async () => {
    const exception = await createPendingException();

    await request(app.getHttpServer())
      .post(`/audit-exceptions/${exception.id}/decisions`)
      .set('Authorization', `Bearer ${auditorToken}`)
      .send({
        decision: 'REJECT',
        reason: 'OTHER',
      })
      .expect(400);
  });

  it('should reject a confirmation containing a rejection reason', async () => {
    const exception = await createPendingException();

    await request(app.getHttpServer())
      .post(`/audit-exceptions/${exception.id}/decisions`)
      .set('Authorization', `Bearer ${auditorToken}`)
      .send({
        decision: 'CONFIRM',
        reason: 'FALSE_POSITIVE',
      })
      .expect(400);
  });

  it('should prevent read-only users from deciding exceptions', async () => {
    await request(app.getHttpServer())
      .post(`/audit-exceptions/${exceptionA}/decisions`)
      .set('Authorization', `Bearer ${readOnlyToken}`)
      .send({ decision: 'CONFIRM' })
      .expect(403);
  });

  it('should prevent decisions in another regional', async () => {
    await request(app.getHttpServer())
      .post(`/audit-exceptions/${exceptionB}/decisions`)
      .set('Authorization', `Bearer ${auditorToken}`)
      .send({ decision: 'CONFIRM' })
      .expect(404);
  });

  it('should persist only one decision under concurrency', async () => {
    const exception = await createPendingException();

    const responses = await Promise.all([
      request(app.getHttpServer())
        .post(`/audit-exceptions/${exception.id}/decisions`)
        .set('Authorization', `Bearer ${auditorToken}`)
        .send({ decision: 'CONFIRM' }),

      request(app.getHttpServer())
        .post(`/audit-exceptions/${exception.id}/decisions`)
        .set('Authorization', `Bearer ${auditorToken}`)
        .send({
          decision: 'REJECT',
          reason: 'FALSE_POSITIVE',
        }),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([
      201, 409,
    ]);

    const saved = await prisma.auditException.findUniqueOrThrow({
      where: { id: exception.id },
      include: { decisions: true },
    });

    expect(saved.decisions).toHaveLength(1);

    expect(saved.status).toBe(
      saved.decisions[0].decision === 'CONFIRM' ? 'CONFIRMED' : 'REJECTED',
    );
  });
});
