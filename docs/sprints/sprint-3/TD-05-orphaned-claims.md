# TD-05: Reassign the orphaned claims so they can be decided

> **Change Engineering Contract** : Sprint 3 : Owner: **siripitch-c (Siripitch Chaiyabutra)**
> Target Branch: `staging`
> Repository path: `docs/sprints/sprint-3/TD-05-orphaned-claims.md`
> Reviewer: **KaiDaoMuKrobb (Pattarawadee Thanapoomthakul)**
> Issue: [#62](https://github.com/KaiDaoMuKrobb/Workflow-and-Approval-System/issues/62)
>
> Written before implementation as mandated by the Final Project Delivery handout section 3.2, which
> requires requirements and contracts before implementation across all three sprints.

---

## 1. Requirements and system context

| Type | ID | Statement |
| :--- | :--- | :--- |
| BR | `BR-01` | A reviewer cannot decide a request they raised themselves |
| BR | `BR-02` | Transitions follow the state machine, and a request in `APPROVED` or `REJECTED` is terminal and immutable |
| BR | `BR-05` | Only the reviewer entitled to the current stage can decide a request |
| FR | `FR-05` | A decision carries a mandatory comment, so the audit trail explains every change |
| SR | `SR-03` | Every state transition writes an `ApprovalHistory` row, and the trail is append-only |
| DEC | `DEC-02 v2.0` | Self-assignment is refused at submit with HTTP 400 `SELF_ASSIGNMENT`. Released in `v0.2.0` |
| DEC | `DEC-06` | Guard order on the review route is 401, then 404, then 403, then 400 |

---

## 2. The defect

`EXP-2026-0006` and `EXP-2026-0010` name the same account as `requesterId` and as
`assignedReviewerId`. They were created during Lab 6 manual testing, before `DEC-02 v2.0` existed.

`src/app/api/requests/[id]/review/route.ts` then refuses every possible caller:

| Caller | Guard reached | Answer |
| :--- | :--- | :--- |
| The account that is both requester and assignee | Step 3, line 65, `BR-01` | 403 `SELF_APPROVAL` |
| Any other reviewer | Step 4, line 90, `BR-05` | 403 `FORBIDDEN` |

No caller passes both guards, so no action can be sent and the claims sit outside a terminal state
indefinitely. This was disclosed as `TD-05` in the Lab 7 report section D.2 and carried into
Deliverable 2 sections A.3, A.3.1, D.3 and E.6.

**The cause is already closed.** `DEC-02 v2.0` refuses self-assignment at
`src/app/api/requests/[id]/submit/route.ts` line 67, before the reviewer is even loaded, so no new
claim can reach this state. What remains is correcting the rows that predate it.

### 2.1 The condition stated precisely

The review route computes who is entitled to act at lines 76 to 80:

```ts
const isSecondStage = target.status === RequestStatus.PENDING_SECOND_APPROVAL;
const entitledReviewerId = isSecondStage
  ? target.secondReviewerId
  : target.assignedReviewerId;
```

A claim is therefore undecidable when, for the stage it is in, **`entitledReviewerId` is null or
equals `requesterId`**. `requesterId === assignedReviewerId` is the first-stage instance of that
rule and the one the two legacy rows exhibit, but it is not the whole rule: a claim at
`PENDING_SECOND_APPROVAL` whose `secondReviewerId` is null, or is the requester, is stuck in exactly
the same way and through the same two guards. The script is specified against the general condition
so that it cannot be defeated by the stage.

---

## 3. Alternatives rejected

| Option | Why not |
| :--- | :--- |
| Let `F-05` RETURN clear them | `action` is parsed at step 6, line 126, after both 403 guards. The owner cannot send `RETURN` any more than they can send `APPROVE`, so the return path is unreachable for these rows |
| A Prisma migration | A migration describes schema. A row correction written as a migration would run against every fresh database, including the grader's, where these rows do not exist, and would either fail or silently match nothing |
| Edit the rows by hand in Prisma Studio or SQL | Leaves no `ApprovalHistory` row, so a claim's routing changes with nothing in the trail to say who changed it or why, which is the condition `SR-03` exists to prevent. It also leaves no repeatable artefact to test or to show as evidence |
| Relax the `BR-01` guard for self-assigned claims | Weakens the rule the course requires to be demonstrated, to work around two rows |

---

## 4. Specification

### 4.1 Scope

In scope, because the claim is waiting on a decision that can never arrive:

| Status | Entitled slot the script repairs |
| :--- | :--- |
| `SUBMITTED` | `assignedReviewerId` |
| `PENDING_SECOND_APPROVAL` | `secondReviewerId` |

Left untouched, with a test for each:

| Status | Why |
| :--- | :--- |
| `DRAFT` | No reviewer is committed yet, and `assignedReviewerId` is null by design. Submitting the claim sets it, and `DEC-02 v2.0` refuses the self-assignment at that point |
| `RETURNED` | The claim is back with its requester, who resubmits through the submit route, where `DEC-02 v2.0` refuses the self-assignment. The row heals itself and needs no intervention |
| `APPROVED`, `REJECTED` | Terminal. `BR-02` makes them immutable, and a decided claim is not waiting on anyone |

### 4.2 Choosing the replacement reviewer

The eligibility rule mirrors the submit route rather than inventing a second one. A candidate must:

1. hold the `REVIEWER` role, as `submit/route.ts` line 80 requires;
2. not be the claim's `requesterId`, as `DEC-02 v2.0` requires;
3. not already occupy the other reviewer slot on the same claim, so a repair cannot put one person
   in both stages and break the dual control `BR-09` exists to enforce.

Among the candidates the script takes the first by `createdAt` ascending, with `email` ascending as
the tie break. The order is specified, not incidental: an unordered pick would make a repair depend
on whatever order the database returned, and `TEST-TD05-09` passes the pool in the opposite order to
prove the rule and not the argument.

The pool itself is an input. `candidateIds` names the reviewers that may receive a reassigned claim;
omitted, every holder of the `REVIEWER` role is a candidate. Two reasons:

1. An operator correcting live rows should be able to say where the work goes. Letting the user table
   decide is acceptable for a seeded database and not for a real one.
2. Without it the candidate depends on how many reviewers happen to exist, which differs between a
   developer database, a freshly seeded CI database and production. A test that does not name the
   pool asserts the row count rather than the rule. Revision 1.1 records how that was found.

If no candidate is eligible the claim is reported as unrepairable and left exactly as it was. The
script does not create a user, and does not relax the rule, to fix a claim.

### 4.3 The audit row

`SR-03` requires a row for every state transition and an append-only trail. A reassignment changes
no status, so it does not fall under that sentence literally, and the row below is written for the
reason the rule exists: nothing about a claim should change without the trail saying who changed it
and why. `ApprovalHistory` requires `actorId`, `fromStatus` and `toStatus`, none of them nullable,
so:

| Column | Value |
| :--- | :--- |
| `action` | `REASSIGN` |
| `fromStatus`, `toStatus` | both the claim's current status, unchanged |
| `actorId` | the operator id supplied at run time |
| `comment` | names `TD-05`, Issue #62, and the reviewer the claim moved to |

`action` is a free-form `String` at `prisma/schema.prisma` line 86, so `REASSIGN` needs **no
migration**. The comment listing the known actions on that line is extended to include it.
`src/app/requests/[id]/page.tsx` renders `entry.action` as text, so the timeline displays the new
row with no interface change.

There is no system account in the seed, and inventing one would put a fictitious user in the audit
trail. The operator id is therefore a required input: the script refuses to run without one, and
refuses an id that does not name an existing user. The trail then names the account the correction
was run under. Every account in this project is synthetic, so that account is necessarily one of the
seeded reviewers rather than a personal one, and the evidence records which was used.

### 4.4 Atomicity

Each claim is repaired in one `prisma.$transaction`: the reviewer slot and its `ApprovalHistory` row
are written together, so a claim can never end up reassigned with nothing to explain it. One failing
claim does not roll back the claims already repaired, and each is reported individually.

The write is also conditional on the row still being the one that was scanned. The scan reads a list
and the repairs are written one at a time, so between the two a reviewer can decide a claim: two
tabs, a slow maintenance window, a second run of the correction. The update therefore matches on the
claim's id, the status it was scanned in, and the slot value it was scanned with, and a match count
of zero means the row moved. The claim is then reported rather than written, because forcing the
write would set a reviewer on a decided claim and append a `REASSIGN` row to a terminal one, which
`BR-02` forbids and section 4.1 excludes from scope. The review route answers its own version of
this race the same way, at lines 263 to 274.

### 4.5 Dry run

`--dry-run` reports what would change and writes nothing. This is the mode used to capture the
before state as evidence, and it is also what makes the script safe to run against the deployed
database first.

### 4.6 Interface

The correction is exported as a function and the command line is a thin wrapper around it, so the
rule is testable without a shell, a server or a live deployment.

```ts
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

export async function reassignOrphanedClaims(
  db: PrismaClient,
  opts: {
    operatorId: string;
    dryRun?: boolean;
    requestIds?: string[];
    candidateIds?: string[];
  }
): Promise<OrphanRepairReport>;

/** One conditional write. False when the claim is no longer the row scanned. */
export async function applyRepair(
  db: PrismaClient,
  claim: RepairTarget,
  newReviewerId: string,
  operatorId: string
): Promise<boolean>;
```

`applyRepair` is exported, not private, for two reasons. It is the unit of work section 4.4
describes, and taking the claim as a value rather than re-reading it is what makes the race in that
section observable: a caller can hand it a row read before the claim changed, which is exactly what
`TEST-TD05-10` does. A test that had to provoke a real race would be timing dependent and would
prove nothing on a fast machine.

The client is a parameter rather than a module import, following `prisma/seed.ts`, which builds its
own `PrismaClient` instead of importing `src/lib/prisma.ts`. `requestIds` scopes a run to named
claims: the test suite uses it so its assertions cannot be disturbed by rows another suite created,
and an operator can use it to repair one claim at a time. Omitted, every claim is scanned.
`candidateIds` narrows the reviewers a repair may choose from, per section 4.2.

The command line lives in a second file, `scripts/fix-orphans.ts`, which builds the client, reads
the operator id and `--dry-run`, calls the function and prints the report. The split is deliberate.
`prisma/seed.ts` invokes `main()` at the top level because nothing ever imports it, and the module
above is imported by the test suite, so the same pattern would run the whole correction against the
test database the moment the suite loaded. Guarding it by inspecting `process.argv` would work until
someone renamed the file. Two files cannot misfire.

In a dry run `repairs` lists what would be written and `applied` is `false`. Nothing distinguishes
the two modes except whether the writes happen, so the report shown as evidence is the report the
real run acts on.

---

## 5. Acceptance criteria

- **`AC-110` (The refusals before the fix):**
  *Given* a claim whose entitled reviewer is its own requester
  *When* the owner, and then an unrelated reviewer, each send a decision
  *Then* the owner receives 403 `SELF_APPROVAL` and the other reviewer receives 403 `FORBIDDEN`, and
  the claim's status and history are unchanged by either attempt.

- **`AC-111` (Reassignment):**
  *Given* an undecidable claim at `SUBMITTED` or `PENDING_SECOND_APPROVAL`
  *When* the correction runs
  *Then* the entitled slot for that stage names an eligible reviewer who is not the requester, the
  status is unchanged, and the claim is reported as repaired.

- **`AC-112` (The decision becomes possible):**
  *Given* a claim repaired under `AC-111`
  *When* the newly named reviewer sends an approval with a valid comment
  *Then* the decision succeeds with HTTP 200 and the claim reaches its next status, which is the
  outcome that was unreachable before.

- **`AC-113` (The correction is recorded):**
  *Given* a claim repaired under `AC-111`
  *When* the history is read
  *Then* exactly one `REASSIGN` row exists for that claim, its `fromStatus` and `toStatus` are both
  the unchanged status, its `actorId` is the operator supplied at run time, and its comment names
  `TD-05`.

- **`AC-114` (Nothing else is touched):**
  *Given* claims at `DRAFT`, `RETURNED`, `APPROVED` and `REJECTED`, and a healthy `SUBMITTED` claim
  whose assigned reviewer is already a different person
  *When* the correction runs
  *Then* none of them is modified and none gains an `ApprovalHistory` row.

- **`AC-115` (Dry run writes nothing):**
  *Given* an undecidable claim
  *When* the correction runs in `--dry-run`
  *Then* it is listed as repairable, and the claim's reviewer slots and history are unchanged.

- **`AC-116` (No eligible reviewer):**
  *Given* an undecidable claim for which no candidate satisfies section 4.2
  *When* the correction runs
  *Then* the claim is reported as unrepairable with the reason, is left exactly as it was, and no
  user is created, and no rule relaxed, to fill the slot.

- **`AC-117` (The choice is reproducible):**
  *Given* an undecidable claim with two eligible candidates, supplied in the reverse of the order
  Section 4.2 fixes
  *When* the correction runs
  *Then* the reviewer with the earlier `createdAt` is chosen, so the same database and the same
  claim always produce the same repair.

- **`AC-118` (The row moved under the correction):**
  *Given* a claim that was scanned as an orphan and has since been decided
  *When* the repair for it is written
  *Then* nothing is written, no `REASSIGN` row is added, the decided claim keeps its status and
  reviewer, and the claim is reported instead.

---

## 6. Software test specification

| Test ID | AC | Level | Description | Expected outcome |
| :--- | :--- | :--- | :--- | :--- |
| **`TEST-TD05-01`** | `AC-110` | API | The owner of a self-assigned claim sends `APPROVE` | 403 `SELF_APPROVAL`, no side effect |
| **`TEST-TD05-02`** | `AC-110` | API | An unrelated reviewer sends `APPROVE` on the same claim | 403 `FORBIDDEN`, no side effect |
| **`TEST-TD05-03`** | `AC-111` | Unit | The correction runs over a `SUBMITTED` orphan | `assignedReviewerId` is an eligible reviewer, status unchanged |
| **`TEST-TD05-03b`** | `AC-111` | Unit | The correction runs over a `PENDING_SECOND_APPROVAL` orphan | `secondReviewerId` is repaired, `assignedReviewerId` untouched |
| **`TEST-TD05-04`** | `AC-112` | API | The named reviewer decides the repaired claim | 200, claim reaches `APPROVED` |
| **`TEST-TD05-05`** | `AC-113` | Unit | The history after a repair | One `REASSIGN` row, both statuses equal, operator recorded |
| **`TEST-TD05-06`** | `AC-114` | Unit | Claims out of scope and a healthy claim | Unmodified, no new history rows |
| **`TEST-TD05-07`** | `AC-115` | Unit | The correction in `--dry-run` | Reported, nothing written |
| **`TEST-TD05-08`** | `AC-116` | Unit | An orphan with no eligible candidate | Reported unrepairable, row unchanged |
| **`TEST-TD05-09`** | `AC-117` | Unit | An empty first stage slot, two eligible candidates passed newest first | The earlier account is chosen |
| **`TEST-TD05-10`** | `AC-118` | Unit | A repair written from a row read before the claim was approved | Declined, no `REASSIGN` row, claim unchanged |

Three of these cases are green before and after this change, by design, and are **not** offered as
red evidence. They are declared as such in the suite header rather than counted among the failures:

| Case | Why it is green from the start |
| :--- | :--- |
| `TEST-TD05-01`, `TEST-TD05-02` | They state the defect. No guard is modified, so both refusals must answer exactly as they always did, before the fix and after it |
| `TEST-TD05-06` | A stub that writes nothing cannot touch a claim out of scope either. The case earns its place by failing if the implemented scan is too broad, which is the risk section 4.1 exists to control, not by failing today |

The red evidence the handout section 4.2 asks for is six cases, captured failing against the stub on
commit `37ad37e` before any behaviour existed: `TEST-TD05-03`, `TEST-TD05-03b`, `TEST-TD05-04`,
`TEST-TD05-05`, `TEST-TD05-07` and `TEST-TD05-08`. Each failed on an assertion about behaviour
rather than on a missing import, and the run is recorded with the six failures and three passes.

`TEST-TD05-09` and `TEST-TD05-10` were added later, in revisions 1.1 and 1.2, after the first run
showed that a case can pass for the wrong reason and that the write needed a condition. They are
**not** offered as captured red evidence and are not counted among the six: `TEST-TD05-09` was
written after the stub was replaced, and `TEST-TD05-10` calls `applyRepair`, which the stub never
had, so the file could not even have compiled against commit `37ad37e`. What they are is the reason
revision 1.1 and 1.2 exist, and they fail on any build where the behaviour they describe is absent.

The red commit adds the script as a stub that scans nothing and writes nothing, so that the suite
resolves its import and every case runs. Without it the file would fail to load and the two cases
that must be green would never execute, which would make the red output evidence of a missing file
rather than of missing behaviour. `F-06` needed a precursor commit for the same reason and recorded
it in the header of `tests/api/requests-second-approval.test.ts`, lines 34 to 38: there the
precursor was the schema and its migration, without which the suite could not compile. Here it is a
module with the right signature and no behaviour. The thing committed differs; the reason is the
same, and in both cases the precursor changes no guard, so the cases that must stay green do.

---

## 7. Files this change touches

| File | Change | Owner |
| :--- | :--- | :--- |
| `scripts/reassign-orphaned-claims.ts` | New. Exports the correction as a function so it is testable. No side effect on import | siripitch-c |
| `scripts/fix-orphans.ts` | New. The command line around it, per section 4.6 | siripitch-c |
| `tests/api/orphaned-claim-reassignment.test.ts` | New. `TEST-TD05-01` to `TEST-TD05-07` | siripitch-c |
| `package.json` | Adds `db:fix-orphans`, alongside `db:seed` | siripitch-c |
| `prisma/schema.prisma` | Extends the comment on line 86 to list `REASSIGN`. No schema change, no migration | siripitch-c |
| `docs/traceability.md` | Records `TD-05` as closed and adds the new test ids | siripitch-c |
| `README.md` | Documents the maintenance command under the database section | siripitch-c |

No route handler, guard or component is modified. `BR-01` and `BR-05` keep refusing exactly what
they refused before, which is why `TEST-TD05-01` and `TEST-TD05-02` must stay green.

---

## 8. Definition of Done

1. Contract reviewed and approved by the peer engineer before implementation is merged.
2. The six cases named in section 6 committed red, with the run output captured, before the script
   exists: `TEST-TD05-03`, `TEST-TD05-03b`, `TEST-TD05-04`, `TEST-TD05-05`, `TEST-TD05-07` and
   `TEST-TD05-08`. Not a range: `TEST-TD05-06` falls inside one and is green by design.
3. Full suite green after the script is added, with the before and after counts recorded.
4. The correction run against the deployed database in `--dry-run` first, then for real, with both
   outputs captured.
5. `EXP-2026-0006` and `EXP-2026-0010` each then carried to a terminal status through the ordinary
   review endpoint, with the result captured. Deliverable 2 states this twice and not identically:
   part C.3 asks that "Both claims can be processed to terminal status via normal API endpoints",
   while part E.7 is done only when "the two claims reach a terminal state through the normal
   endpoints". The second is the stricter reading, so it governs. Decidable is what `TEST-TD05-04`
   proves, and decidable is not decided.
6. `TD-05` marked closed in `docs/traceability.md`, and reported as closed in the Final book.

---

## 9. Revision history

| Version | Date | Author | Summary of changes |
| :--- | :--- | :--- | :--- |
| 1.0 | 29 Nov 2026 | siripitch-c | Initial contract, written before implementation. Two points depart from the plan recorded in Issue #62, both after reading the route code. **The stuck condition is generalised** in section 2.1: the issue describes `requesterId === assignedReviewerId`, which is only the first-stage instance. The route reads `secondReviewerId` at the second stage, so a claim awaiting a second approval is stuck under the same two guards when that slot is null or holds the requester, and the specification now covers both. **`RETURNED` is removed from scope.** The issue says the script repairs any claim that is neither `DRAFT` nor terminal, which includes `RETURNED`, but a returned claim is back with its requester and heals itself on resubmission because `DEC-02 v2.0` refuses the self-assignment, so repairing it would alter a row that is not stuck. Also fixes the operator question the issue left implicit: `ApprovalHistory.actorId` is not nullable and there is no system account in the seed, so section 4.3 makes the operator id a required input rather than inventing a user. |
| 1.1 | 30 Nov 2026 | siripitch-c | Revised after the first green run, which was not green. `TEST-TD05-08` failed and the reason mattered more than the case: version 1.0 assumed the database held the two reviewers `prisma/seed.ts` creates, and it holds three. `tests/api/reports.test.ts` upserts `carol.reports@test.com` as a `REVIEWER` in its `beforeAll` and removes only requests and items in its `afterAll`, so the account survives every run. The correction rightly found that third reviewer eligible, which means the five repair cases that did pass had passed by accident: the candidate they asserted depended on a population that differs between a developer database, a freshly seeded CI database and production, and `fileParallelism: false` makes it depend on suite order too. **Added `candidateIds`** to section 4.2 and 4.6 so the pool is named rather than discovered, which an operator writing to live rows needs in its own right. Every case now passes it. **Added `AC-117` and `TEST-TD05-09`**, which cover the ordering rule that section 4.2 had always specified and nothing had tested, and which also reach the empty first stage slot that section 2.1 describes and no other case exercised. The leaked account in `reports.test.ts` is a separate defect in a separate file and is reported separately, not fixed here. |
| 1.2 | 01 Dec 2026 | siripitch-c | Revised after reading the finished implementation against this document. **The write was not conditional.** The scan read a list and each repair was written afterwards with `where: { id }` alone, so a claim decided between the two would have had its reviewer overwritten and a `REASSIGN` row appended while terminal. That breaks `BR-03` and contradicts section 4.1 of this document, which excludes decided claims from scope. The same defect class is already guarded in `review/route.ts` at lines 263 to 274, and section 4.4 now specifies the same treatment: the update matches on the id, the scanned status and the scanned slot value, and a count of zero reports the claim instead of forcing it. **Added `AC-118` and `TEST-TD05-10`**, and **exported `applyRepair`** in section 4.6 so the condition is observable from a test without depending on timing. Also refused an empty `--requests` or `--candidates` value at the command line, which previously read as no restriction and would have silently widened the pool the operator had tried to narrow. Corrected the claim in section 6 that `TEST-TD05-09` was red against commit `37ad37e`: it was written after the stub was replaced, and `TEST-TD05-10` could not have compiled against that commit at all, so neither is counted as captured red evidence. |
| 1.3 | 03 Dec 2026 | siripitch-c | Revised after checking every citation in this document against its source rather than against our own notes. **The definition of done asked for less than the team promised.** Item 4 required the two claims to be "shown decidable" after the correction. Deliverable 2 part E.7 is done only when "the two claims reach a terminal state through the normal endpoints", and part C.3 words it as being able to process them to terminal status through the normal API. Decidable is what `TEST-TD05-04` proves; carrying each claim to a terminal status is a separate step, and it is now item 5. Also corrected the suite header, which listed `TEST-TD05-09` among the cases captured red on commit `37ad37e`: that commit holds nine cases and not that one, and the file in its present form imports `applyRepair`, which the stub never exported, so it could not have compiled there at all. The captured red evidence is six cases, as section 6 already stated. Item 2 of this section named that set as the range `TEST-TD05-03` to `TEST-TD05-07`, which includes `TEST-TD05-06`, green by design, and leaves out `TEST-TD05-08`, which was red; the six are now listed rather than ranged. **The rule cited for a decided claim was the wrong one.** Revision 1.2 and the code, tests and traceability row it produced all cited `BR-03`. `BR-03` is immutability after submission and restrains the requester from editing a submitted claim's items or header fields. The rule that makes `APPROVED` and `REJECTED` immutable is `BR-02`, as `docs/srs.md` states in its closing line and as `docs/traceability.md` already records against each of the two. `src/app/api/requests/[id]/review/route.ts` cites `BR-02` for this same race. Every citation in this change now reads `BR-02`; the 1.2 row above is left as it was written. `SR-03` was also leaned on too hard: it covers state transitions and an append-only trail, and a reassignment is neither, so section 4.3 now says the row is written for the reason the rule exists rather than because the rule compels it, and the rejected alternative no longer claims a hand edit breaks it. |
