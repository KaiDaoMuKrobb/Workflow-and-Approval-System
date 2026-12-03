import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { NextRequest } from 'next/server';
import { POST as reviewHandler } from '../../src/app/api/requests/[id]/review/route';
import {
  reassignOrphanedClaims,
  applyRepair,
} from '../../scripts/reassign-orphaned-claims';
import { prisma } from '../../src/lib/prisma';
import { signToken } from '../../src/lib/auth';
import { Prisma, RequestStatus, Role } from '@prisma/client';

/**
 * TD-05: the orphaned claims that no caller can decide.
 * Contract: docs/sprints/sprint-3/TD-05-orphaned-claims.md (AC-110..AC-118), Issue #62.
 *
 * EXP-2026-0006 and EXP-2026-0010 name one account as both requester and
 * assigned reviewer. The guard order in review/route.ts then refuses everyone:
 * step 3 at line 65 answers 403 SELF_APPROVAL to the owner, step 4 at line 90
 * answers 403 FORBIDDEN to anyone else. Neither guard is modified by this
 * change, and neither should be.
 *
 * Red/green honesty, which the Final Delivery handout section 4.2 asks for.
 *
 * Green before and after, by design, and NOT offered as red evidence:
 *
 *   TEST-TD05-01, -02   the two refusals. They state the defect. No guard
 *                       changes, so both must keep answering as they do today
 *   TEST-TD05-06        a stub that writes nothing cannot touch a claim out of
 *                       scope either. This case earns its place by failing if
 *                       the implemented scan is too broad, not by failing now
 *
 * Red on commit 37ad37e, the commit this file arrived in, against the stub it
 * was committed with. Six cases, and that is the whole of the captured red
 * evidence:
 *
 *   TEST-TD05-03        the first stage slot is not repaired
 *   TEST-TD05-03b       nor the second stage slot
 *   TEST-TD05-04        so the decision that should become possible still 403s
 *   TEST-TD05-05        no REASSIGN row is written
 *   TEST-TD05-07        a dry run reports nothing it would repair
 *   TEST-TD05-08        an unrepairable claim is not reported either
 *
 * Written after the stub was replaced, and so NOT offered as red evidence:
 *
 *   TEST-TD05-09        added with contract revision 1.1
 *   TEST-TD05-10        added with revision 1.2. It calls applyRepair, which
 *                       the stub never exported, so this file in its present
 *                       form could not have compiled against 37ad37e at all
 *
 * The stub was committed with this file on purpose. Without it the import above
 * would not resolve, nothing would run, and the red output would prove a file
 * was missing rather than that behaviour was. Contract section 6 records this.
 *
 * Every call below passes candidateIds. The first version of this suite did
 * not, and assumed the database held the two reviewers the seed creates. It
 * holds three: tests/api/reports.test.ts upserts carol.reports@test.com and
 * never removes it, so the account survives every run. TEST-TD05-08 failed
 * because the correction rightly found that third reviewer eligible, and the
 * five cases that passed had passed by accident, since the candidate depended
 * on a population that differs between a developer database, a freshly seeded
 * CI database and production. Naming the pool makes each case answer the rule
 * instead of the row count. Contract revision 1.1 records it.
 *
 * David is both the operator the audit row records and, in most fixtures, the
 * eligible replacement, because Carol raises the orphans. The two coinciding is
 * a property of these fixtures, not of the rule: TEST-TD05-09 separates them.
 */
describe('TD-05: orphaned claim reassignment (AC-110..AC-118)', () => {
  const TAG = `TD05-${Date.now()}`;

  let aliceId: string;
  let carolId: string;
  let davidId: string;

  let carolCookie: string;
  let davidCookie: string;

  const createdIds: string[] = [];

  /**
   * Seeds a claim directly. No endpoint can produce an orphan any more: the
   * DEC-02 v2.0 guard at submit/route.ts line 67 refuses self-assignment, which
   * is exactly why the rows that remain have to be corrected by a script.
   */
  async function makeClaim(opts: {
    suffix: string;
    requesterId: string;
    status: RequestStatus;
    assignedReviewerId: string | null;
    secondReviewerId?: string | null;
    total?: string;
    stageOneHistory?: boolean;
  }) {
    const total = opts.total ?? '7850.00';
    const created = await prisma.expenseRequest.create({
      data: {
        requestNumber: `${TAG}-${opts.suffix}`,
        title: `${TAG} ${opts.suffix}`,
        description: 'Fixture created by the TD-05 reassignment suite',
        totalAmount: new Prisma.Decimal(total),
        status: opts.status,
        requesterId: opts.requesterId,
        assignedReviewerId: opts.assignedReviewerId,
        secondReviewerId: opts.secondReviewerId ?? null,
        items: {
          create: [
            {
              category: 'TRAVEL',
              description: 'Conference flights',
              amount: new Prisma.Decimal(total),
            },
          ],
        },
        history: {
          // A DRAFT has never been submitted, so it gets no history row. Giving
          // it a SUBMIT row would make the fixture describe a claim that cannot
          // exist, and the case below counts on the difference.
          create: [
            ...(opts.status === RequestStatus.DRAFT
              ? []
              : [
                  {
                    actorId: opts.requesterId,
                    fromStatus: RequestStatus.DRAFT,
                    toStatus: RequestStatus.SUBMITTED,
                    action: 'SUBMIT',
                    comment: 'Request submitted for managerial review',
                  },
                ]),
            ...(opts.stageOneHistory
              ? [
                  {
                    actorId: opts.assignedReviewerId ?? opts.requesterId,
                    fromStatus: RequestStatus.SUBMITTED,
                    toStatus: RequestStatus.PENDING_SECOND_APPROVAL,
                    action: 'APPROVE_STAGE_1',
                    comment: 'Approved at the first stage, escalating for dual control',
                  },
                ]
              : []),
          ],
        },
      },
    });
    createdIds.push(created.id);
    return created.id;
  }

  function decide(id: string, body: unknown, cookie?: string) {
    return reviewHandler(
      new NextRequest(`http://localhost:3000/api/requests/${id}/review`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
        body: JSON.stringify(body),
      }),
      { params: { id } }
    );
  }

  /** A refusal, or a claim out of scope, must leave the record exactly as it was. */
  async function expectUnchanged(
    id: string,
    expected: {
      status: RequestStatus;
      assignedReviewerId: string | null;
      secondReviewerId?: string | null;
      historyCount: number;
    }
  ) {
    const stored = await prisma.expenseRequest.findUnique({ where: { id } });
    expect(stored?.status).toBe(expected.status);
    expect(stored?.assignedReviewerId).toBe(expected.assignedReviewerId);
    expect(stored?.secondReviewerId ?? null).toBe(expected.secondReviewerId ?? null);
    expect(await prisma.approvalHistory.count({ where: { requestId: id } })).toBe(
      expected.historyCount
    );
  }

  beforeAll(async () => {
    const [alice, carol, david] = await Promise.all([
      prisma.user.findUnique({ where: { email: 'alice.req@test.com' } }),
      prisma.user.findUnique({ where: { email: 'carol.rev@test.com' } }),
      prisma.user.findUnique({ where: { email: 'david.both@test.com' } }),
    ]);

    if (!alice || !carol || !david) {
      throw new Error('Seed users not found. Run `npx prisma db seed` first.');
    }

    // The fixtures below only reproduce TD-05 if Carol genuinely holds the
    // REVIEWER role: a requester could never have been assigned as reviewer,
    // because submit/route.ts line 80 refuses a non-reviewer regardless of
    // DEC-02. David must be a second, distinct reviewer or section 4.2 has no
    // candidate to choose.
    expect(carol.role).toBe(Role.REVIEWER);
    expect(david.role).toBe(Role.REVIEWER);
    expect(alice.role).toBe(Role.REQUESTER);

    aliceId = alice.id;
    carolId = carol.id;
    davidId = david.id;

    const cookieFor = (u: NonNullable<typeof carol>) =>
      `expense_session=${signToken({
        id: u.id,
        email: u.email,
        name: u.name,
        role: u.role,
        department: u.department,
      })}`;

    carolCookie = cookieFor(carol);
    davidCookie = cookieFor(david);
  });

  afterAll(async () => {
    await prisma.approvalHistory.deleteMany({ where: { requestId: { in: createdIds } } });
    await prisma.expenseItem.deleteMany({ where: { requestId: { in: createdIds } } });
    await prisma.expenseRequest.deleteMany({ where: { id: { in: createdIds } } });
    await prisma.$disconnect();
  });

  // ------------------------------------------------- AC-110, the defect itself

  it('TEST-TD05-01 / AC-110 (BR-01): the owner of a self-assigned claim is refused SELF_APPROVAL', async () => {
    const id = await makeClaim({
      suffix: 'OWNER-REFUSED',
      requesterId: carolId,
      status: RequestStatus.SUBMITTED,
      assignedReviewerId: carolId,
    });

    const res = await decide(
      id,
      { action: 'APPROVE', comment: 'Approving my own claim' },
      carolCookie
    );
    const body = await res.json();

    expect(res.status).toBe(403);
    expect(body.error.code).toBe('SELF_APPROVAL');

    await expectUnchanged(id, {
      status: RequestStatus.SUBMITTED,
      assignedReviewerId: carolId,
      historyCount: 1,
    });
  });

  it('TEST-TD05-02 / AC-110 (BR-05): every other reviewer is refused FORBIDDEN on the same claim', async () => {
    const id = await makeClaim({
      suffix: 'OTHER-REFUSED',
      requesterId: carolId,
      status: RequestStatus.SUBMITTED,
      assignedReviewerId: carolId,
    });

    const res = await decide(
      id,
      { action: 'APPROVE', comment: 'Clearing a stuck claim' },
      davidCookie
    );
    const body = await res.json();

    // Not SELF_APPROVAL: David did not raise it. He simply is not the assignee,
    // and the assignee is the requester, so the claim belongs to nobody who can
    // act on it. Together with TEST-TD05-01 this is the whole of TD-05.
    expect(res.status).toBe(403);
    expect(body.error.code).toBe('FORBIDDEN');

    await expectUnchanged(id, {
      status: RequestStatus.SUBMITTED,
      assignedReviewerId: carolId,
      historyCount: 1,
    });
  });

  // ------------------------------------------------------ AC-111, the repair

  it('TEST-TD05-03 / AC-111: a SUBMITTED orphan is reassigned to an eligible reviewer', async () => {
    const id = await makeClaim({
      suffix: 'FIRST-STAGE',
      requesterId: carolId,
      status: RequestStatus.SUBMITTED,
      assignedReviewerId: carolId,
    });

    const report = await reassignOrphanedClaims(prisma, {
      operatorId: davidId,
      candidateIds: [carolId, davidId],
      requestIds: [id],
    });

    expect(report.applied).toBe(true);
    expect(report.scanned).toBe(1);
    expect(report.unrepairable).toHaveLength(0);
    expect(report.repairs).toHaveLength(1);
    expect(report.repairs[0]).toMatchObject({
      requestId: id,
      stage: 'FIRST',
      previousReviewerId: carolId,
      newReviewerId: davidId,
    });

    const stored = await prisma.expenseRequest.findUnique({ where: { id } });
    expect(stored?.assignedReviewerId).toBe(davidId);
    // The repair moves the reviewer and nothing else. A correction that also
    // advanced or reset the status would be rewriting history, not repairing it.
    expect(stored?.status).toBe(RequestStatus.SUBMITTED);
    expect(stored?.requesterId).toBe(carolId);
    expect(stored?.secondReviewerId).toBeNull();
  });

  it('TEST-TD05-03b / AC-111: a PENDING_SECOND_APPROVAL orphan has its second slot repaired, not its first', async () => {
    // The second stage reads secondReviewerId, not assignedReviewerId, so a
    // null second slot is stuck through the same two guards. Contract 2.1.
    const id = await makeClaim({
      suffix: 'SECOND-STAGE',
      requesterId: aliceId,
      status: RequestStatus.PENDING_SECOND_APPROVAL,
      assignedReviewerId: carolId,
      secondReviewerId: null,
      total: '69000.00',
      stageOneHistory: true,
    });

    const report = await reassignOrphanedClaims(prisma, {
      operatorId: davidId,
      candidateIds: [carolId, davidId],
      requestIds: [id],
    });

    expect(report.scanned).toBe(1);
    expect(report.repairs).toHaveLength(1);
    expect(report.repairs[0]).toMatchObject({
      requestId: id,
      stage: 'SECOND',
      previousReviewerId: null,
      newReviewerId: davidId,
    });

    const stored = await prisma.expenseRequest.findUnique({ where: { id } });
    expect(stored?.secondReviewerId).toBe(davidId);
    // Carol granted the first approval. Overwriting her would erase who did,
    // and would let one person hold both stages, which is the whole of BR-09.
    expect(stored?.assignedReviewerId).toBe(carolId);
    expect(stored?.status).toBe(RequestStatus.PENDING_SECOND_APPROVAL);
  });

  // -------------------------------------------- AC-112, the point of the fix

  it('TEST-TD05-04 / AC-112: the reviewer named by the repair can decide the claim', async () => {
    const id = await makeClaim({
      suffix: 'DECIDABLE-AGAIN',
      requesterId: carolId,
      status: RequestStatus.SUBMITTED,
      assignedReviewerId: carolId,
    });

    await reassignOrphanedClaims(prisma, {
      operatorId: davidId,
      candidateIds: [carolId, davidId],
      requestIds: [id],
    });

    const res = await decide(
      id,
      { action: 'APPROVE', comment: 'Receipts verified against the travel policy' },
      davidCookie
    );
    const body = await res.json();

    // This is the outcome TD-05 made unreachable. TEST-TD05-02 is the same
    // caller, the same claim shape and the same payload, answered 403.
    expect(res.status).toBe(200);
    expect(body.data.request.status).toBe(RequestStatus.APPROVED);

    const stored = await prisma.expenseRequest.findUnique({ where: { id } });
    expect(stored?.status).toBe(RequestStatus.APPROVED);
  });

  // ------------------------------------------------- AC-113, the audit trail

  it('TEST-TD05-05 / AC-113 (SR-03): the repair writes one REASSIGN row naming the operator', async () => {
    const id = await makeClaim({
      suffix: 'AUDITED',
      requesterId: carolId,
      status: RequestStatus.SUBMITTED,
      assignedReviewerId: carolId,
    });

    await reassignOrphanedClaims(prisma, {
      operatorId: davidId,
      candidateIds: [carolId, davidId],
      requestIds: [id],
    });

    const rows = await prisma.approvalHistory.findMany({
      where: { requestId: id },
      orderBy: { createdAt: 'asc' },
    });

    expect(rows).toHaveLength(2);
    expect(rows[0].action).toBe('SUBMIT');

    const reassign = rows[1];
    expect(reassign.action).toBe('REASSIGN');
    // A reassignment is not a transition. Both ends are the status the claim
    // already had, so the trail cannot be read as a decision that never happened.
    expect(reassign.fromStatus).toBe(RequestStatus.SUBMITTED);
    expect(reassign.toStatus).toBe(RequestStatus.SUBMITTED);
    expect(reassign.actorId).toBe(davidId);
    expect(reassign.comment).toContain('TD-05');
  });

  // --------------------------------------------------- AC-114, what is not touched

  it('TEST-TD05-06 / AC-114: claims out of scope and a healthy claim are left alone', async () => {
    const draft = await makeClaim({
      suffix: 'OUT-DRAFT',
      requesterId: carolId,
      status: RequestStatus.DRAFT,
      assignedReviewerId: carolId,
    });
    const returned = await makeClaim({
      suffix: 'OUT-RETURNED',
      requesterId: carolId,
      status: RequestStatus.RETURNED,
      assignedReviewerId: carolId,
    });
    const approved = await makeClaim({
      suffix: 'OUT-APPROVED',
      requesterId: carolId,
      status: RequestStatus.APPROVED,
      assignedReviewerId: carolId,
    });
    const rejected = await makeClaim({
      suffix: 'OUT-REJECTED',
      requesterId: carolId,
      status: RequestStatus.REJECTED,
      assignedReviewerId: carolId,
    });
    // In scope by status, but not stuck: Alice raised it and Carol can decide it.
    const healthy = await makeClaim({
      suffix: 'HEALTHY',
      requesterId: aliceId,
      status: RequestStatus.SUBMITTED,
      assignedReviewerId: carolId,
    });

    const report = await reassignOrphanedClaims(prisma, {
      operatorId: davidId,
      candidateIds: [carolId, davidId],
      requestIds: [draft, returned, approved, rejected, healthy],
    });

    expect(report.repairs).toHaveLength(0);
    expect(report.unrepairable).toHaveLength(0);

    // DRAFT: no reviewer is committed yet, and submitting it is refused by
    // DEC-02 v2.0. RETURNED: back with its requester, who heals it by
    // resubmitting. APPROVED and REJECTED: terminal under BR-02.
    await expectUnchanged(draft, {
      status: RequestStatus.DRAFT,
      assignedReviewerId: carolId,
      historyCount: 0,
    });
    await expectUnchanged(returned, {
      status: RequestStatus.RETURNED,
      assignedReviewerId: carolId,
      historyCount: 1,
    });
    await expectUnchanged(approved, {
      status: RequestStatus.APPROVED,
      assignedReviewerId: carolId,
      historyCount: 1,
    });
    await expectUnchanged(rejected, {
      status: RequestStatus.REJECTED,
      assignedReviewerId: carolId,
      historyCount: 1,
    });

    await expectUnchanged(healthy, {
      status: RequestStatus.SUBMITTED,
      assignedReviewerId: carolId,
      historyCount: 1,
    });
  });

  // ------------------------------------------------------- AC-115, the dry run

  it('TEST-TD05-07 / AC-115: a dry run reports the repair and writes nothing', async () => {
    const id = await makeClaim({
      suffix: 'DRY-RUN',
      requesterId: carolId,
      status: RequestStatus.SUBMITTED,
      assignedReviewerId: carolId,
    });

    const report = await reassignOrphanedClaims(prisma, {
      operatorId: davidId,
      candidateIds: [carolId, davidId],
      requestIds: [id],
      dryRun: true,
    });

    // The report is the same report the real run acts on, which is what makes
    // it usable as the before state in the evidence.
    expect(report.applied).toBe(false);
    expect(report.scanned).toBe(1);
    expect(report.repairs).toHaveLength(1);
    expect(report.repairs[0]).toMatchObject({
      requestId: id,
      stage: 'FIRST',
      newReviewerId: davidId,
    });

    await expectUnchanged(id, {
      status: RequestStatus.SUBMITTED,
      assignedReviewerId: carolId,
      historyCount: 1,
    });
  });

  // ------------------------------------------- AC-116, nothing to repair with

  it('TEST-TD05-08 / AC-116: an orphan with no eligible reviewer is reported, not forced', async () => {
    // Carol raised it, so she is excluded as the requester. David holds the
    // first stage, so he is excluded from the second. The pool passed below is
    // therefore exhausted, and the script does not invent a reviewer to fill
    // the slot.
    const id = await makeClaim({
      suffix: 'NO-CANDIDATE',
      requesterId: carolId,
      status: RequestStatus.PENDING_SECOND_APPROVAL,
      assignedReviewerId: davidId,
      secondReviewerId: null,
      total: '69000.00',
      stageOneHistory: true,
    });

    const report = await reassignOrphanedClaims(prisma, {
      operatorId: davidId,
      candidateIds: [carolId, davidId],
      requestIds: [id],
    });

    expect(report.repairs).toHaveLength(0);
    expect(report.unrepairable).toHaveLength(1);
    expect(report.unrepairable[0].requestId).toBe(id);
    expect(report.unrepairable[0].reason).toBeTruthy();

    await expectUnchanged(id, {
      status: RequestStatus.PENDING_SECOND_APPROVAL,
      assignedReviewerId: davidId,
      secondReviewerId: null,
      historyCount: 2,
    });
  });

  // ------------------------------------- AC-117, the choice is reproducible

  it('TEST-TD05-09 / AC-117: with two eligible candidates the earlier account wins, whatever order they arrive in', async () => {
    // An empty first stage slot is the other half of contract section 2.1:
    // null matches no session id, so step 4 refuses everyone here too, exactly
    // as it does when the slot holds the requester.
    const id = await makeClaim({
      suffix: 'ORDERED',
      requesterId: aliceId,
      status: RequestStatus.SUBMITTED,
      assignedReviewerId: null,
    });

    // Alice raised it and is not a reviewer, so Carol and David are both
    // eligible. The pool is passed newest first on purpose: a repair that took
    // whatever order it was handed would pick David and still look correct.
    const report = await reassignOrphanedClaims(prisma, {
      operatorId: davidId,
      candidateIds: [davidId, carolId],
      requestIds: [id],
    });

    expect(report.repairs).toHaveLength(1);
    expect(report.repairs[0]).toMatchObject({
      requestId: id,
      stage: 'FIRST',
      previousReviewerId: null,
      newReviewerId: carolId,
    });

    const stored = await prisma.expenseRequest.findUnique({ where: { id } });
    expect(stored?.assignedReviewerId).toBe(carolId);
  });

  // ------------------------ AC-118, the row moved under the correction's feet

  it('TEST-TD05-10 / AC-118 (BR-02): a claim decided between the scan and the write is not reassigned', async () => {
    const id = await makeClaim({
      suffix: 'RACED',
      requesterId: carolId,
      status: RequestStatus.SUBMITTED,
      assignedReviewerId: carolId,
    });

    // What the scan would have read.
    const scanned = await prisma.expenseRequest.findUniqueOrThrow({ where: { id } });

    // What happened while the correction was still working through its list.
    // Contrived here, ordinary in a maintenance window: a reviewer with the
    // claim open in another tab, or a retry of the correction itself.
    await prisma.expenseRequest.update({
      where: { id },
      data: { status: RequestStatus.APPROVED, assignedReviewerId: davidId },
    });

    const written = await applyRepair(prisma, scanned, davidId, davidId);

    // Declined, not forced. Without the condition in the update this would
    // rewrite the reviewer of a decided claim and append a REASSIGN row to a
    // terminal one, which BR-02 forbids and contract section 4.1 excludes.
    expect(written).toBe(false);

    const stored = await prisma.expenseRequest.findUnique({ where: { id } });
    expect(stored?.status).toBe(RequestStatus.APPROVED);
    expect(stored?.assignedReviewerId).toBe(davidId);
    expect(await prisma.approvalHistory.count({ where: { requestId: id } })).toBe(1);
    expect(
      await prisma.approvalHistory.count({
        where: { requestId: id, action: 'REASSIGN' },
      })
    ).toBe(0);
  });
});
