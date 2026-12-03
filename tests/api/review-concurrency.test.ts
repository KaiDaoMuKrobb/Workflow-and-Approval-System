import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { NextRequest } from 'next/server';
import { POST as reviewHandler } from '../../src/app/api/requests/[id]/review/route';
import { prisma } from '../../src/lib/prisma';
import { signToken } from '../../src/lib/auth';
import { Prisma, RequestStatus, Role } from '@prisma/client';

/**
 * F-10 - AC-102, the concurrent decision guard.
 *
 * review/route.ts writes the new status with a conditional updateMany whose
 * where clause repeats the status it read, and treats `count === 0` as the
 * claim having been decided by someone else in between. Nothing proved that
 * until this suite: every other review test sends one request at a time, and a
 * lost update is invisible to a test that never races.
 *
 * What a lost update costs here is not a stale read. It is a second
 * ApprovalHistory row on a claim that is already terminal, which breaks BR-02
 * and leaves an audit trail that contradicts itself.
 */
describe('Feature F-10: Concurrent decisions on one claim (AC-102)', () => {
  const TAG = `F10-RACE-${Date.now()}`;

  let aliceId: string;
  let carolId: string;
  let carolCookie: string;

  const createdIds: string[] = [];

  async function makeSubmittedRequest(suffix: string) {
    const created = await prisma.expenseRequest.create({
      data: {
        requestNumber: `${TAG}-${suffix}`,
        title: `${TAG} ${suffix}`,
        description: 'Fixture created by the F-10 concurrency suite',
        totalAmount: new Prisma.Decimal('1500.00'),
        status: RequestStatus.SUBMITTED,
        requesterId: aliceId,
        assignedReviewerId: carolId,
        items: {
          create: [
            { category: 'TRAVEL', description: 'Taxi both ways', amount: new Prisma.Decimal('1500.00') },
          ],
        },
        history: {
          create: {
            actorId: aliceId,
            fromStatus: RequestStatus.DRAFT,
            toStatus: RequestStatus.SUBMITTED,
            action: 'SUBMIT',
            comment: 'Request submitted for managerial review',
          },
        },
      },
    });
    createdIds.push(created.id);
    return created.id;
  }

  function decide(id: string, body: unknown, cookie: string) {
    return reviewHandler(
      new NextRequest(`http://localhost:3000/api/requests/${id}/review`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify(body),
      }),
      { params: { id } }
    );
  }

  beforeAll(async () => {
    const [alice, carol] = await Promise.all([
      prisma.user.findUnique({ where: { email: 'alice.req@test.com' } }),
      prisma.user.findUnique({ where: { email: 'carol.rev@test.com' } }),
    ]);

    if (!alice || !carol) {
      throw new Error('Seed users not found. Run `npx prisma db seed` first.');
    }

    aliceId = alice.id;
    carolId = carol.id;
    expect(carol.role).toBe(Role.REVIEWER);

    carolCookie = `expense_session=${signToken({
      id: carol.id,
      email: carol.email,
      name: carol.name,
      role: carol.role,
      department: carol.department,
    })}`;
  });

  afterAll(async () => {
    await prisma.approvalHistory.deleteMany({ where: { requestId: { in: createdIds } } });
    await prisma.expenseItem.deleteMany({ where: { requestId: { in: createdIds } } });
    await prisma.expenseRequest.deleteMany({ where: { id: { in: createdIds } } });
    await prisma.$disconnect();
  });

  it('TEST-102 / AC-102: two decisions sent at once leave one winner and one refusal', async () => {
    const id = await makeSubmittedRequest('BOTH');
    const before = await prisma.approvalHistory.count({ where: { requestId: id } });

    const [first, second] = await Promise.all([
      decide(id, { action: 'APPROVE', comment: 'Approved against the receipts' }, carolCookie),
      decide(id, { action: 'REJECT', comment: 'Rejected, receipts missing' }, carolCookie),
    ]);

    const statuses = [first.status, second.status].sort();
    expect(statuses.filter((s) => s === 200)).toHaveLength(1);

    // The loser is refused by the rule, not by a crash. 400 is what step 5
    // answers for a claim that is no longer awaiting a decision; 409 is the
    // other outcome the contract allows.
    const loser = statuses.find((s) => s !== 200);
    expect([400, 409]).toContain(loser);

    const after = await prisma.approvalHistory.findMany({ where: { requestId: id } });
    expect(after).toHaveLength(before + 1);

    const stored = await prisma.expenseRequest.findUnique({ where: { id } });
    expect([RequestStatus.APPROVED, RequestStatus.REJECTED]).toContain(stored!.status);

    // The decision that was written and the row that explains it must agree.
    const written = after.find((h) => h.action === 'APPROVE' || h.action === 'REJECT');
    expect(written).toBeDefined();
    expect(written!.toStatus).toBe(stored!.status);
  });

  it('TEST-102b: a decision taken after the claim is terminal is refused and writes nothing', async () => {
    const id = await makeSubmittedRequest('AFTER');

    const firstRes = await decide(
      id,
      { action: 'APPROVE', comment: 'Approved against the receipts' },
      carolCookie
    );
    expect(firstRes.status).toBe(200);

    const between = await prisma.approvalHistory.count({ where: { requestId: id } });

    const secondRes = await decide(
      id,
      { action: 'REJECT', comment: 'Changed my mind about this claim' },
      carolCookie
    );

    expect([400, 409]).toContain(secondRes.status);
    expect(await prisma.approvalHistory.count({ where: { requestId: id } })).toBe(between);

    const stored = await prisma.expenseRequest.findUnique({ where: { id } });
    expect(stored?.status).toBe(RequestStatus.APPROVED);
  });

  it('TEST-102c: decisions sent at once on different claims all succeed', async () => {
    // The success direction. A route that answered 400 to every second request
    // in flight would pass both tests above and make the queue unusable the
    // moment two reviewers worked at the same time.
    const [a, b] = await Promise.all([
      makeSubmittedRequest('PARALLEL-A'),
      makeSubmittedRequest('PARALLEL-B'),
    ]);

    const [resA, resB] = await Promise.all([
      decide(a, { action: 'APPROVE', comment: 'Approved against the receipts' }, carolCookie),
      decide(b, { action: 'APPROVE', comment: 'Approved against the receipts' }, carolCookie),
    ]);

    expect(resA.status).toBe(200);
    expect(resB.status).toBe(200);

    const stored = await prisma.expenseRequest.findMany({ where: { id: { in: [a, b] } } });
    expect(stored.every((r) => r.status === RequestStatus.APPROVED)).toBe(true);
  });
});
