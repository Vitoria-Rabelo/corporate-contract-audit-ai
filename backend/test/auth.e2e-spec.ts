import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomBytes, randomUUID } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { Role } from '../src/generated/prisma/enums';
import { hashPassword } from '../src/auth/password';

describe('Authentication (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let regionalId: string;
  let userId: string;

  const email = `${randomUUID()}@example.test`;
  const password = randomBytes(16).toString('hex');

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();

    prisma = app.get(PrismaService);

    const regional = await prisma.regional.create({
      data: {
        code: `TEST-${randomUUID()}`,
        name: 'Test Regional',
      },
    });

    regionalId = regional.id;

    const user = await prisma.user.create({
      data: {
        name: 'Test Auditor',
        email,
        passwordHash: await hashPassword(password),
        role: Role.AUDITOR,
        regionalId,
      },
    });

    userId = user.id;
  });

  afterAll(async () => {
    try {
      if (prisma && userId) {
        await prisma.user.deleteMany({
          where: { id: userId },
        });
      }

      if (prisma && regionalId) {
        await prisma.regional.deleteMany({
          where: { id: regionalId },
        });
      }
    } finally {
      await app?.close();
    }
  });

  it('should authenticate a valid user', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password })
      .expect(200);

    expect(response.body.accessToken).toEqual(expect.any(String));

    expect(response.body.user).toMatchObject({
      id: userId,
      email,
      role: Role.AUDITOR,
      regionalId,
    });

    expect(response.body.user).not.toHaveProperty('passwordHash');
  });

  it('should reject invalid credentials', async () => {
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password: 'incorrect-password' })
      .expect(401);
  });

  it('should reject an invalid request body', async () => {
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'invalid-email', password })
      .expect(400);
  });

  it('should reject requests without a token', async () => {
    await request(app.getHttpServer())
      .get('/auth/me')
      .expect(401);
  });

  it('should reject an invalid token', async () => {
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', 'Bearer invalid-token')
      .expect(401);
  });

  it('should return the authenticated user profile', async () => {
    const login = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password })
      .expect(200);

    const response = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${login.body.accessToken}`)
      .expect(200);

    expect(response.body).toMatchObject({
      id: userId,
      email,
      role: Role.AUDITOR,
      regionalId,
    });

    expect(response.body).not.toHaveProperty('passwordHash');
  });

  it('should reject a deactivated user with a previously valid token', async () => {
    const login = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password })
      .expect(200);

    await prisma.user.update({
      where: { id: userId },
      data: { isActive: false },
    });

    try {
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${login.body.accessToken}`)
        .expect(401);
    } finally {
      await prisma.user.update({
        where: { id: userId },
        data: { isActive: true },
      });
    }
  });
});
