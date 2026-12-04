import type { PrismaClient } from '@prisma/client';
import { RequestStatus, Role } from '@prisma/client';

/**
 * TD-05 maintenance correction. Issue #62.
 * Contract: docs/sprints/sprint-3/TD-05-orphaned-claims.md (AC-110..AC-118)
 *
 * EXP-2026-0006 and EXP-2026-0010 name one account as both requester and
 * assigned reviewer, so src/app/api/requests/[id]/review/route.ts refuses every
 * caller: step 3 at line 65 answers 403 SELF_APPROVAL to the owner, step 4 at
 * line 90 answers 403 FORBIDDEN to anybody else. The claims cannot be decided.
 *
 * The cause is closed. DEC-02 v2.0, at submit/route.ts line 67, refuses
 * self-assignment, so no new claim can reach this state. This file corrects the
 * rows that predate it, and nothing else: no guard, route or component changes,
 * which is why TEST-TD05-01 and TEST-TD05-02 must stay green.
 *
 * Importing this module has no side effect. The command line is
 * scripts/fix-orphans.ts, for the reason given in contract section 4.6.
 */

/** The statuses where a claim is waiting on a decision. Contract section 4.1. */
const IN_SCOPE: RequestStatus[] = [
  RequestStatus.SUBMITTED,
  RequestStatus.PENDING_SECOND_APPROVAL,
];

export interface OrphanRepair {
  requestId: string;
  requestNumber: string;
  stage: 'FIRST' | 'SECOND';
  previousReviewerId: string | null;
  newReviewerId: string;
}

export interface OrphanRepairReport {
  scanned: number;
  repairs: OrphanRepair[];
  unrepairable: { requestId: string; requestNumber: string; reason: string }[];
  applied: boolean;
}

export interface ReassignOptions {
  /**
   * The user recorded as `actorId` on the REASSIGN row. Required: contract
   * section 4.3 refuses to invent a system account, because a fictitious user
   * in the audit trail is worse than no correction at all.
   */
  operatorId: string;
  /** Report what would change and write nothing. */
  dryRun?: boolean;
  /** Scope the scan to these claims. Omitted, every claim is scanned. */
  requestIds?: string[];
  /**
   * Restrict which reviewers may receive a reassigned claim. Omitted, every
   * user holding the REVIEWER role is a candidate.
   *
   * An operator correcting live rows should be able to say where the work goes
   * rather than let the table decide, and the test suite needs it for a second
   * reason: without it the candidate a repair picks depends on how many
   * reviewers happen to exist, which differs between a developer database, a
   * freshly seeded CI database and production. Contract section 4.2.
   */
  candidateIds?: string[];
}

/** The fields a repair reads off a claim. Narrow on purpose, so a caller can
 *  hand this function a row it read earlier and the staleness is visible. */
export interface RepairTarget {
  id: string;
  status: RequestStatus;
  requesterId: string;
  assignedReviewerId: string | null;
  secondReviewerId: string | null;
}

/**
 * Writes one repair, or declines to. Returns false when the claim is no longer
 * the row that was scanned.
 *
 * The condition is the point. Between the scan and this write a reviewer can
 * decide the claim: two tabs, a slow maintenance window, a retry. Without it
 * the update would set a reviewer on a claim that is already APPROVED and
 * append a REASSIGN row to a terminal claim, breaking BR-02 and contract
 * section 4.1, which says a decided claim is never touched. With it the write
 * matches nothing and the caller is told, exactly as the review route answers
 * its own version of this race at lines 263 to 274.
 */
export async function applyRepair(
  db: PrismaClient,
  claim: RepairTarget,
  newReviewerId: string,
  operatorId: string
): Promise<boolean> {
  const isSecondStage = claim.status === RequestStatus.PENDING_SECOND_APPROVAL;

  return db.$transaction(async (tx) => {
    const { count } = await tx.expenseRequest.updateMany({
      where: {
        id: claim.id,
        // Still the same status, and the slot still holds what was scanned.
        status: claim.status,
        ...(isSecondStage
          ? { secondReviewerId: claim.secondReviewerId }
          : { assignedReviewerId: claim.assignedReviewerId }),
      },
      data: isSecondStage
        ? { secondReviewerId: newReviewerId }
        : { assignedReviewerId: newReviewerId },
    });

    if (count === 0) return false;

    const reviewer = await tx.user.findUnique({ where: { id: newReviewerId } });

    await tx.approvalHistory.create({
      data: {
        requestId: claim.id,
        actorId: operatorId,
        // A reassignment is not a transition. Both ends are the status the
        // claim already had, so the trail cannot be misread as a decision.
        fromStatus: claim.status,
        toStatus: claim.status,
        action: 'REASSIGN',
        comment: `TD-05 (Issue #62): the ${
          isSecondStage ? 'second' : 'assigned'
        } reviewer slot could not be satisfied by any caller, so the claim was reassigned to ${
          reviewer?.name ?? newReviewerId
        }`,
      },
    });

    return true;
  });
}

export async function reassignOrphanedClaims(
  db: PrismaClient,
  opts: ReassignOptions
): Promise<OrphanRepairReport> {
  if (!opts.operatorId) {
    throw new Error('operatorId is required: the audit row records who ran the correction');
  }

  const operator = await db.user.findUnique({ where: { id: opts.operatorId } });
  if (!operator) {
    throw new Error(
      `operatorId ${opts.operatorId} does not name an existing user, so the REASSIGN row would have no actor`
    );
  }

  const claims = await db.expenseRequest.findMany({
    where: {
      status: { in: IN_SCOPE },
      ...(opts.requestIds ? { id: { in: opts.requestIds } } : {}),
    },
    orderBy: { requestNumber: 'asc' },
  });

  // Read once. Contract section 4.2 fixes the order so that the candidate a
  // repair picks is reproducible, rather than whatever the database returned.
  const reviewers = await db.user.findMany({
    where: {
      role: Role.REVIEWER,
      ...(opts.candidateIds ? { id: { in: opts.candidateIds } } : {}),
    },
    orderBy: [{ createdAt: 'asc' }, { email: 'asc' }],
  });

  const repairs: OrphanRepair[] = [];
  const unrepairable: OrphanRepairReport['unrepairable'] = [];

  for (const claim of claims) {
    // Which slot the review route reads for this claim's stage, lines 76 to 80.
    const isSecondStage = claim.status === RequestStatus.PENDING_SECOND_APPROVAL;
    const entitledReviewerId = isSecondStage
      ? claim.secondReviewerId
      : claim.assignedReviewerId;

    // Contract section 2.1. Not `requesterId === assignedReviewerId`: that is
    // only the first stage instance. A claim whose entitled slot is empty is
    // refused by the same step 4, because null matches no session id.
    const stuck =
      entitledReviewerId === null || entitledReviewerId === claim.requesterId;
    if (!stuck) continue;

    const otherSlotId = isSecondStage
      ? claim.assignedReviewerId
      : claim.secondReviewerId;

    const candidate = reviewers.find(
      (r) => r.id !== claim.requesterId && r.id !== otherSlotId
    );

    if (!candidate) {
      // Leave it exactly as it is. Creating a user to fill the slot would
      // invent an approver, and relaxing the rule would put one person on both
      // stages, which is the whole of BR-09.
      unrepairable.push({
        requestId: claim.id,
        requestNumber: claim.requestNumber,
        reason: opts.candidateIds
          ? 'No reviewer among the candidates given is eligible: each is either the requester or already holds the other stage'
          : 'No user holds the REVIEWER role who is neither the requester nor the reviewer already on the other stage',
      });
      continue;
    }

    const repair: OrphanRepair = {
      requestId: claim.id,
      requestNumber: claim.requestNumber,
      stage: isSecondStage ? 'SECOND' : 'FIRST',
      previousReviewerId: entitledReviewerId,
      newReviewerId: candidate.id,
    };

    if (!opts.dryRun) {
      // The slot and the row that explains it are written together, so a claim
      // can never end up reassigned with nothing in the trail to say why, and
      // the write is conditional on the row still being the one scanned.
      // Contract section 4.4.
      const written = await applyRepair(db, claim, candidate.id, opts.operatorId);

      if (!written) {
        unrepairable.push({
          requestId: claim.id,
          requestNumber: claim.requestNumber,
          reason:
            'The claim changed between the scan and the write, so nothing was applied. Run the correction again to see its current state',
        });
        continue;
      }
    }

    repairs.push(repair);
  }

  return {
    scanned: claims.length,
    repairs,
    unrepairable,
    applied: !opts.dryRun,
  };
}
