import type { PrismaClient } from '@prisma/client';

/**
 * TD-05 maintenance correction. Issue #62.
 * Contract: docs/sprints/sprint-3/TD-05-orphaned-claims.md
 *
 * STUB. This commit carries the contract and the failing suite only. Every
 * behaviour in section 4 of the contract is unimplemented: the scan matches
 * nothing and no row is written, which is why TEST-TD05-03, -03b, -04, -05,
 * -07 and -08 fail on assertions about behaviour.
 *
 * The stub exists so the suite resolves this import and all nine cases execute.
 * Without it the file would not load, TEST-TD05-01, -02 and -06 would never
 * run, and the red output would be evidence of a missing file rather than of
 * missing behaviour. The F-06 contract records the same reason for its own
 * precursor commit, at revision 1.1.
 */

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
   * The user recorded as `actorId` on the REASSIGN row. Required: section 4.3
   * of the contract refuses to invent a system account, because a fictitious
   * user in the audit trail is worse than no correction.
   */
  operatorId: string;
  /** Report what would change and write nothing. */
  dryRun?: boolean;
  /** Scope the scan to these claims. Omitted, every claim is scanned. */
  requestIds?: string[];
}

export async function reassignOrphanedClaims(
  _db: PrismaClient,
  opts: ReassignOptions
): Promise<OrphanRepairReport> {
  if (!opts.operatorId) {
    throw new Error('operatorId is required: the audit row records who ran the correction');
  }

  return {
    scanned: 0,
    repairs: [],
    unrepairable: [],
    applied: !opts.dryRun,
  };
}
