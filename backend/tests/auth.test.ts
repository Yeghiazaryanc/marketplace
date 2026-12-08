import { DemoRole, PrismaClient, User } from '@prisma/client';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { REFRESH_COOKIE_NAME } from '../src/modules/auth/auth.controller';

interface StoredUser extends User {}

function createInMemoryPrismaStub() {
  const users: StoredUser[] = [];
  let seq = 1;

  const demoSeller: StoredUser = {
    id: '11111111-1111-4111-8111-111111111101',
    email: 'alex.morgan@swaply.demo',
    username: 'alexmorgan',
    passwordHash: bcrypt.hashSync('SwaplyDemo1!', 10),
    firstName: 'Alex',
    lastName: 'Morgan',
    bio: 'Demo seller',
    avatarUrl: null,
    isDemo: true,
    demoRole: DemoRole.SELLER,
    tokenVersion: 0,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };

  const demoBuyer: StoredUser = {
    id: '11111111-1111-4111-8111-111111111102',
    email: 'maya.chen@swaply.demo',
    username: 'mayachen',
    passwordHash: bcrypt.hashSync('SwaplyDemo1!', 10),
    firstName: 'Maya',
    lastName: 'Chen',
    bio: 'Demo buyer',
    avatarUrl: null,
    isDemo: true,
    demoRole: DemoRole.BUYER,
    tokenVersion: 0,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };

  users.push(demoSeller, demoBuyer);

  const stub = {
    $queryRaw: async () => [{ '?column?': 1 }],
    $disconnect: async () => undefined,
    user: {
      findFirst: async ({ where }: { where: Record<string, unknown> }) => {
        if (Array.isArray(where.OR)) {
          const conditions = where.OR as Array<{ email?: string; username?: string }>;
          return (
            users.find((u) =>
              conditions.some(
                (c) =>
                  (c.email && u.email === c.email) ||
                  (c.username && u.username === c.username)
              )
            ) ?? null
          );
        }
        if ('isDemo' in where) {
          return (
            users.find(
              (u) => u.isDemo === where.isDemo && u.demoRole === where.demoRole
            ) ?? null
          );
        }
        return null;
      },
      findUnique: async ({
        where,
      }: {
        where: { id?: string; email?: string };
      }) => {
        if (where.id) {
          return users.find((u) => u.id === where.id) ?? null;
        }
        if (where.email) {
          return users.find((u) => u.email === where.email) ?? null;
        }
        return null;
      },
      create: async ({ data }: { data: Omit<StoredUser, 'id' | 'tokenVersion' | 'createdAt' | 'updatedAt'> }) => {
        const now = new Date();
        const created: StoredUser = {
          ...data,
          bio: data.bio ?? '',
          avatarUrl: data.avatarUrl ?? null,
          isDemo: data.isDemo ?? false,
          demoRole: data.demoRole ?? null,
          id: `00000000-0000-4000-8000-${String(seq++).padStart(12, '0')}`,
          tokenVersion: 0,
          createdAt: now,
          updatedAt: now,
        };
        users.push(created);
        return created;
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: { tokenVersion?: { increment: number } };
      }) => {
        const found = users.find((u) => u.id === where.id);
        if (!found) {
          throw new Error('User not found');
        }
        if (data.tokenVersion?.increment) {
          found.tokenVersion += data.tokenVersion.increment;
        }
        found.updatedAt = new Date();
        return found;
      },
    },
  };

  return stub as unknown as PrismaClient;
}

describe('Auth Module & Security Flows', () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(async () => {
    const { authService } = await import('../src/modules/auth/auth.service');
    const stubPrisma = createInMemoryPrismaStub();
    (authService as unknown as { db: PrismaClient }).db = stubPrisma;

    const authMiddlewareMod = await import('../src/shared/middlewares/auth.middleware');
    const { prisma: realPrisma } = await import('../src/infrastructure/db/prisma');
    realPrisma.user.findUnique = stubPrisma.user.findUnique;
    realPrisma.$queryRaw = stubPrisma.$queryRaw;
    void authMiddlewareMod;

    app = createApp();
  });

  it('registers a new user and never exposes passwordHash or tokenVersion', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      email: 'narek@example.com',
      username: 'narek_dev',
      password: 'StrongPassword123!',
      firstName: 'Narek',
      lastName: 'Grigoryan',
    });

    expect(res.status).toBe(201);
    expect(res.body.data.accessToken).toBeTypeOf('string');
    expect(res.body.data.user.email).toBe('narek@example.com');
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.body.data.user.tokenVersion).toBeUndefined();
    expect(res.headers['set-cookie']).toBeDefined();
  });

  it('returns 409 Conflict when registering with duplicate email or username', async () => {
    await request(app).post('/api/v1/auth/register').send({
      email: 'dup@example.com',
      username: 'dupuser',
      password: 'StrongPassword123!',
      firstName: 'Dup',
      lastName: 'User',
    });

    const dupRes = await request(app).post('/api/v1/auth/register').send({
      email: 'dup@example.com',
      username: 'otheruser',
      password: 'StrongPassword123!',
      firstName: 'Dup',
      lastName: 'Two',
    });

    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe('CONFLICT');
  });

  it('returns generic 401 on invalid credentials and allows valid login + /me', async () => {
    await request(app).post('/api/v1/auth/register').send({
      email: 'login.test@example.com',
      username: 'logintest',
      password: 'CorrectPassword1!',
      firstName: 'Login',
      lastName: 'Test',
    });

    const badLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'login.test@example.com',
      password: 'WrongPassword!',
    });
    expect(badLogin.status).toBe(401);
    expect(badLogin.body.error.message).toBe('Invalid email or password');

    const goodLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'login.test@example.com',
      password: 'CorrectPassword1!',
    });
    expect(goodLogin.status).toBe(200);

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${goodLogin.body.data.accessToken as string}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('login.test@example.com');
  });

  it('logs in via 1-click demo BUYER and SELLER roles', async () => {
    const buyerRes = await request(app).post('/api/v1/auth/demo').send({ role: 'BUYER' });
    expect(buyerRes.status).toBe(200);
    expect(buyerRes.body.data.user.isDemo).toBe(true);
    expect(buyerRes.body.data.user.demoRole).toBe('BUYER');

    const sellerRes = await request(app).post('/api/v1/auth/demo').send({ role: 'SELLER' });
    expect(sellerRes.status).toBe(200);
    expect(sellerRes.body.data.user.demoRole).toBe('SELLER');
  });

  it('refreshes session via cookie and revokes old refresh token after logout-all', async () => {
    const demoRes = await request(app).post('/api/v1/auth/demo').send({ role: 'BUYER' });
    const cookies = demoRes.headers['set-cookie'] as unknown as string[];
    const refreshCookieHeader = cookies.find((c) => c.startsWith(`${REFRESH_COOKIE_NAME}=`))!;
    const accessToken = demoRes.body.data.accessToken as string;

    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', refreshCookieHeader);
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeTypeOf('string');

    const logoutAllRes = await request(app)
      .post('/api/v1/auth/logout-all')
      .set('Authorization', `Bearer ${accessToken}`)
      .set('Cookie', refreshCookieHeader);
    expect(logoutAllRes.status).toBe(200);

    const staleRefreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', refreshCookieHeader);
    expect(staleRefreshRes.status).toBe(401);
  });
});