import { PrismaClient } from '@prisma/client';
import { reassignOrphanedClaims } from './reassign-orphaned-claims';

/**
 * Command line around reassignOrphanedClaims. TD-05, Issue #62.
 * Contract: docs/sprints/sprint-3/TD-05-orphaned-claims.md section 4.6
 *
 * Separate from the module it calls, because that module is imported by
 * tests/api/orphaned-claim-reassignment.test.ts. prisma/seed.ts can invoke its
 * own main() at the top level only because nothing ever imports it; the same
 * pattern here would run the correction against the test database the moment
 * the suite loaded.
 *
 *   npm run db:fix-orphans -- --operator=<userId> --dry-run
 *   npm run db:fix-orphans -- --operator=<userId>
 *   npm run db:fix-orphans -- --operator=<userId> --requests=<id,id> --candidates=<id,id>
 *
 * The operator may also come from FIX_ORPHANS_OPERATOR_ID. It is recorded as
 * the actor on every REASSIGN row, so it names the person who ran the
 * correction, never a placeholder.
 */

function flagValue(name: string): string | undefined {
  const prefix = `--${name}=`;
  const hit = process.argv.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length).trim() : undefined;
}

async function main() {
  const operatorId = flagValue('operator') ?? process.env.FIX_ORPHANS_OPERATOR_ID;
  const dryRun = process.argv.includes('--dry-run');
  const scoped = flagValue('requests');
  const candidates = flagValue('candidates');

  if (!operatorId) {
    console.error(
      'An operator is required. Pass --operator=<userId> or set FIX_ORPHANS_OPERATOR_ID.'
    );
    console.error('The id is recorded as the actor on every REASSIGN row. Contract section 4.3.');
    process.exit(1);
  }

  // An empty list is refused rather than read as "no restriction". A typed
  // --candidates= with nothing after it would otherwise widen the pool to every
  // reviewer, which is the opposite of what the operator asked for.
  const idList = (raw: string | undefined, flag: string) => {
    if (raw === undefined) return undefined;
    const ids = raw.split(',').map((s) => s.trim()).filter(Boolean);
    if (ids.length === 0) {
      console.error(`--${flag} was given with no ids. Omit the flag, or name at least one id.`);
      process.exit(1);
    }
    return ids;
  };

  const prisma = new PrismaClient();

  try {
    const report = await reassignOrphanedClaims(prisma, {
      operatorId,
      dryRun,
      requestIds: idList(scoped, 'requests'),
      candidateIds: idList(candidates, 'candidates'),
    });

    console.log(dryRun ? 'DRY RUN. Nothing was written.' : 'Correction applied.');
    console.log(`Claims examined: ${report.scanned}`);
    console.log(
      `${dryRun ? 'Would repair' : 'Repaired'}: ${report.repairs.length}`
    );

    for (const r of report.repairs) {
      console.log(
        `  ${r.requestNumber}  stage ${r.stage}  ${
          r.previousReviewerId ?? '(empty)'
        } -> ${r.newReviewerId}`
      );
    }

    if (report.unrepairable.length > 0) {
      console.log(`Unrepairable: ${report.unrepairable.length}`);
      for (const u of report.unrepairable) {
        console.log(`  ${u.requestNumber}  ${u.reason}`);
      }
      console.log(
        'These rows were left exactly as they were. Section 4.2 of the contract explains why.'
      );
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
