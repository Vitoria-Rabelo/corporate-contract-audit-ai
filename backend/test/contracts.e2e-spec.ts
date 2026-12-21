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

    auditorToken = await createUserAndLogin(Role.AUDITOR, regionalA);

    readOnlyToken = await createUserAndLogin(Role.READ_ONLY, regionalB);

    adminToken = await createUserAndLogin(Role.ADMIN, regionalA);
  }, 15000);

  afterAll(async () => {
    try {
      if (prisma) {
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
});
