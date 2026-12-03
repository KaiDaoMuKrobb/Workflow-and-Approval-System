import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as exportReportsHandler } from '../../src/app/api/reports/export/route';
import { prisma } from '../../src/lib/prisma';
import { signToken } from '../../src/lib/auth';
import { RequestStatus } from '@prisma/client';

describe('Feature F-09: Financial Reimbursement Report Export (FR-10 / BR-10)', () => {
  let aliceId: string;
  let bobId: string;
  let carolId: string;

  let aliceCookie: string;
  let carolCookie: string;

  const createdRequestIds: string[] = [];
  const testEmails = [
    'alice.export@test.com',
    'bob.export@test.com',
    'carol.export@test.com',
  ];

  beforeAll(async () => {
    const alice = await prisma.user.upsert({
      where: { email: 'alice.export@test.com' },
      update: { role: 'REQUESTER', department: 'Engineering' },
      create: {
        email: 'alice.export@test.com',
        passwordHash: 'dummy',
        name: 'Alice Export',
        role: 'REQUESTER',
        department: 'Engineering',
      },
    });
    aliceId = alice.id;
    aliceCookie = signToken({
      id: alice.id,
      email: alice.email,
      role: alice.role,
      name: alice.name,
      department: alice.department,
    });

    const bob = await prisma.user.upsert({
      where: { email: 'bob.export@test.com' },
      update: { role: 'REQUESTER', department: 'Marketing' },
      create: {
        email: 'bob.export@test.com',
        passwordHash: 'dummy',
        name: 'Bob Export',
        role: 'REQUESTER',
        department: 'Marketing',
      },
    });
    bobId = bob.id;

    const carol = await prisma.user.upsert({
      where: { email: 'carol.export@test.com' },
      update: { role: 'REVIEWER', department: 'Management' },
      create: {
        email: 'carol.export@test.com',
        passwordHash: 'dummy',
        name: 'Carol Export Reviewer',
        role: 'REVIEWER',
        department: 'Management',
      },
    });
    carolId = carol.id;
    carolCookie = signToken({
      id: carol.id,
      email: carol.email,
      role: carol.role,
      name: carol.name,
      department: carol.department,
    });

    // Clean any stale fixtures from previous interrupted runs
    await prisma.approvalHistory.deleteMany({
      where: { request: { title: { startsWith: '[TEST-F09]' } } },
    });
    await prisma.expenseItem.deleteMany({
      where: { request: { title: { startsWith: '[TEST-F09]' } } },
    });
    await prisma.expenseRequest.deleteMany({
      where: { title: { startsWith: '[TEST-F09]' } },
    });

    // 1. Engineering APPROVED claim in November 2026 with RFC 4180 special chars
    const req1 = await prisma.expenseRequest.create({
      data: {
        requestNumber: 'EXP-EXP-0001',
        title: '[TEST-F09] Dinner, Team "A"',
        description: 'Client dinner',
        totalAmount: 4500.5,
        status: RequestStatus.APPROVED,
        requesterId: aliceId,
        assignedReviewerId: carolId,
        createdAt: new Date('2026-11-15T10:00:00.000Z'),
        items: {
          create: [
            { category: 'MEALS', description: 'Course "VIP", Set 1', amount: 4500.5 },
          ],
        },
        history: {
          create: [
            {
              actorId: aliceId,
              fromStatus: RequestStatus.DRAFT,
              toStatus: RequestStatus.SUBMITTED,
              action: 'SUBMIT',
              comment: 'Submitted for review',
              createdAt: new Date('2026-11-15T10:05:00.000Z'),
            },
            {
              actorId: carolId,
              fromStatus: RequestStatus.SUBMITTED,
              toStatus: RequestStatus.APPROVED,
              action: 'APPROVE',
              comment: 'Approved receipt verified',
              createdAt: new Date('2026-11-16T09:00:00.000Z'),
            },
          ],
        },
      },
    });
    createdRequestIds.push(req1.id);

    // 2. Marketing APPROVED claim in December 2026
    const req2 = await prisma.expenseRequest.create({
      data: {
        requestNumber: 'EXP-EXP-0002',
        title: '[TEST-F09] Dec Campaign Banners',
        description: 'Marketing booth printables',
        totalAmount: 12000.0,
        status: RequestStatus.APPROVED,
        requesterId: bobId,
        assignedReviewerId: carolId,
        createdAt: new Date('2026-12-02T10:00:00.000Z'),
        items: {
          create: [
            { category: 'OTHER', description: 'Vinyl Banners', amount: 12000.0 },
          ],
        },
        history: {
          create: [
            {
              actorId: bobId,
              fromStatus: RequestStatus.DRAFT,
              toStatus: RequestStatus.SUBMITTED,
              action: 'SUBMIT',
              comment: 'Submitted',
              createdAt: new Date('2026-12-02T10:05:00.000Z'),
            },
            {
              actorId: carolId,
              fromStatus: RequestStatus.SUBMITTED,
              toStatus: RequestStatus.APPROVED,
              action: 'APPROVE',
              comment: 'Approved for Q4 event',
              createdAt: new Date('2026-12-02T11:00:00.000Z'),
            },
          ],
        },
      },
    });
    createdRequestIds.push(req2.id);

    // 3. Engineering SUBMITTED (non-approved) claim - must be excluded by default
    const req3 = await prisma.expenseRequest.create({
      data: {
        requestNumber: 'EXP-EXP-0003',
        title: '[TEST-F09] Pending Laptop',
        description: 'Awaiting decision',
        totalAmount: 35000.0,
        status: RequestStatus.SUBMITTED,
        requesterId: aliceId,
        assignedReviewerId: carolId,
        createdAt: new Date('2026-11-20T10:00:00.000Z'),
        items: {
          create: [
            { category: 'EQUIPMENT', description: 'Laptop', amount: 35000.0 },
          ],
        },
      },
    });
    createdRequestIds.push(req3.id);
  });

  afterAll(async () => {
    if (createdRequestIds.length > 0) {
      await prisma.approvalHistory.deleteMany({
        where: { requestId: { in: createdRequestIds } },
      });
      await prisma.expenseItem.deleteMany({
        where: { requestId: { in: createdRequestIds } },
      });
      await prisma.expenseRequest.deleteMany({
        where: { id: { in: createdRequestIds } },
      });
    }
    await prisma.user.deleteMany({
      where: { email: { in: testEmails } },
    });
    await prisma.$disconnect();
  });

  it('TEST-90 / AC-90: unauthenticated export attempt returns HTTP 401 UNAUTHENTICATED', async () => {
    const req = new NextRequest('http://localhost:3000/api/reports/export');
    const res = await exportReportsHandler(req);
    const body = await res.json();

    expect(res.status).toBe(401);
    expect(body.success).toBe(false);
    expect(body.error.code).toBe('UNAUTHENTICATED');
  });

  it('TEST-91 / AC-91 (BR-10): requester role export attempt returns HTTP 403 FORBIDDEN', async () => {
    const req = new NextRequest('http://localhost:3000/api/reports/export?format=csv');
    req.headers.set('cookie', `expense_session=${aliceCookie}`);

    const res = await exportReportsHandler(req);
    const body = await res.json();

    expect(res.status).toBe(403);
    expect(body.success).toBe(false);
    expect(body.error.code).toBe('FORBIDDEN');
  });

  it('TEST-91b / DEC-06: invalid format, date range, or status returns HTTP 400 VALIDATION_ERROR', async () => {
    const badFormatReq = new NextRequest('http://localhost:3000/api/reports/export?format=xml');
    badFormatReq.headers.set('cookie', `expense_session=${carolCookie}`);
    const badFormatRes = await exportReportsHandler(badFormatReq);
    expect(badFormatRes.status).toBe(400);
    expect((await badFormatRes.json()).error.code).toBe('VALIDATION_ERROR');

    const badDatesReq = new NextRequest('http://localhost:3000/api/reports/export?from=2026-12-10&to=2026-11-01');
    badDatesReq.headers.set('cookie', `expense_session=${carolCookie}`);
    const badDatesRes = await exportReportsHandler(badDatesReq);
    expect(badDatesRes.status).toBe(400);
    expect((await badDatesRes.json()).error.code).toBe('VALIDATION_ERROR');

    const badStatusReq = new NextRequest('http://localhost:3000/api/reports/export?status=INVALID_STATUS');
    badStatusReq.headers.set('cookie', `expense_session=${carolCookie}`);
    const badStatusRes = await exportReportsHandler(badStatusReq);
    expect(badStatusRes.status).toBe(400);
    expect((await badStatusRes.json()).error.code).toBe('VALIDATION_ERROR');

    // DEC-09: DRAFT claims are unsubmitted private work and cannot be exported
    const draftStatusReq = new NextRequest('http://localhost:3000/api/reports/export?status=DRAFT');
    draftStatusReq.headers.set('cookie', `expense_session=${carolCookie}`);
    const draftStatusRes = await exportReportsHandler(draftStatusReq);
    expect(draftStatusRes.status).toBe(400);
    expect((await draftStatusRes.json()).error.code).toBe('VALIDATION_ERROR');
  });

  it('TEST-92 / AC-92 & TEST-94 / AC-94: reviewer downloads RFC 4180 CSV with attachment headers and APPROVED default filter', async () => {
    const req = new NextRequest('http://localhost:3000/api/reports/export?format=csv');
    req.headers.set('cookie', `expense_session=${carolCookie}`);

    const res = await exportReportsHandler(req);
    const text = await res.text();

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/csv');
    expect(res.headers.get('content-disposition')).toMatch(
      /^attachment; filename="expense-report-\d{4}-\d{2}-\d{2}\.csv"$/
    );

    const lines = text.trim().split('\n');
    expect(lines[0]).toContain('requestNumber,title,status,requesterName,requesterDepartment');
    expect(text).toContain('EXP-EXP-0001');
    expect(text).toContain('"[TEST-F09] Dinner, Team ""A"""');
    expect(text).toContain('"MEALS: Course ""VIP"", Set 1 (4500.50)"');
    expect(text).toContain('EXP-EXP-0002');
    expect(text).not.toContain('EXP-EXP-0003');
  });

  it('TEST-93 / AC-93: date range and department query parameters strictly scope exported rows', async () => {
    const novReq = new NextRequest(
      'http://localhost:3000/api/reports/export?format=json&from=2026-11-01&to=2026-11-30'
    );
    novReq.headers.set('cookie', `expense_session=${carolCookie}`);
    const novRes = await exportReportsHandler(novReq);
    const novRows = await novRes.json();

    expect(novRes.status).toBe(200);
    const novNumbers = novRows.map((r: any) => r.requestNumber);
    expect(novNumbers).toContain('EXP-EXP-0001');
    expect(novNumbers).not.toContain('EXP-EXP-0002');
    expect(novNumbers).not.toContain('EXP-EXP-0003');

    const mktReq = new NextRequest(
      'http://localhost:3000/api/reports/export?format=json&department=Marketing&from=2026-12-01&to=2026-12-31'
    );
    mktReq.headers.set('cookie', `expense_session=${carolCookie}`);
    const mktRes = await exportReportsHandler(mktReq);
    const mktRows = await mktRes.json();

    expect(mktRes.status).toBe(200);
    expect(mktRows.every((r: any) => r.requesterDepartment === 'Marketing')).toBe(true);
    expect(mktRows.some((r: any) => r.requestNumber === 'EXP-EXP-0002')).toBe(true);
    expect(mktRows.some((r: any) => r.requestNumber === 'EXP-EXP-0001')).toBe(false);
  });

  it('TEST-95 / AC-95: JSON export format returns HTTP 200 structured array with attachment header and line items', async () => {
    const req = new NextRequest(
      'http://localhost:3000/api/reports/export?format=json&from=2026-11-01&to=2026-11-30&department=Engineering'
    );
    req.headers.set('cookie', `expense_session=${carolCookie}`);

    const res = await exportReportsHandler(req);
    const payload = await res.json();

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('application/json');
    expect(res.headers.get('content-disposition')).toMatch(
      /^attachment; filename="expense-report-\d{4}-\d{2}-\d{2}\.json"$/
    );
    expect(Array.isArray(payload)).toBe(true);

    const row = payload.find((r: any) => r.requestNumber === 'EXP-EXP-0001');
    expect(row).toBeDefined();
    expect(row).toMatchObject({
      requestNumber: 'EXP-EXP-0001',
      title: '[TEST-F09] Dinner, Team "A"',
      status: 'APPROVED',
      requesterName: 'Alice Export',
      requesterDepartment: 'Engineering',
      reviewerName: 'Carol Export Reviewer',
      itemCount: 1,
      totalAmount: '4500.50',
    });
    expect(row.submittedAt).toBeTruthy();
    expect(row.decidedAt).toBeTruthy();
    expect(Array.isArray(row.items)).toBe(true);
    expect(row.items[0]).toEqual({
      category: 'MEALS',
      description: 'Course "VIP", Set 1',
      amount: '4500.50',
    });
  });

  it('TEST-96 / AC-96: zero matching records returns header-only CSV and empty JSON array', async () => {
    const emptyCsvReq = new NextRequest(
      'http://localhost:3000/api/reports/export?format=csv&from=2020-01-01&to=2020-01-31'
    );
    emptyCsvReq.headers.set('cookie', `expense_session=${carolCookie}`);
    const emptyCsvRes = await exportReportsHandler(emptyCsvReq);
    const csvText = await emptyCsvRes.text();

    expect(emptyCsvRes.status).toBe(200);
    const csvLines = csvText.trim().split('\n');
    expect(csvLines).toHaveLength(1);
    expect(csvLines[0]).toContain('requestNumber,title,status');

    const emptyJsonReq = new NextRequest(
      'http://localhost:3000/api/reports/export?format=json&from=2020-01-01&to=2020-01-31'
    );
    emptyJsonReq.headers.set('cookie', `expense_session=${carolCookie}`);
    const emptyJsonRes = await exportReportsHandler(emptyJsonReq);
    const jsonRows = await emptyJsonRes.json();

    expect(emptyJsonRes.status).toBe(200);
    expect(jsonRows).toEqual([]);
  });
});
