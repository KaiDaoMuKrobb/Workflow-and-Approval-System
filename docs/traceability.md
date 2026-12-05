# Requirements Traceability Matrix

> **Final Delivery: complete product, release `v1.0.0` at commit `dab5f19`**  
> **Authors:** Pattarawadee Thanapoomthakul (67070503435), Siripitch Chaiyabutra (67070503440)  
> **Repository path:** `docs/traceability.md`  
> **Companion documents:** `docs/features.md` (feature definitions), `docs/srs.md` (requirements specification), `docs/system-sds.md` (software design)

---

## 1. How to Read This Matrix

Traceability runs bidirectionally to ensure full alignment between product scope and code:

1. **Forward Traceability (section 2):** Maps every functional requirement, business rule, and non-functional requirement to the feature that delivers it, the allocated sprint, acceptance criteria, test specifications, and verified status.
2. **Backward Traceability (section 3):** Maps individual numbered acceptance criteria to executable test suites, test files, assertion levels, and current execution results.
3. **Coverage & Gaps Analysis (section 4):** Distinguishes specification coverage from test execution coverage, explicitly disclosing deferred verification for subsequent increments.
4. **Change Register (section 5):** Chronological log of approved scope revisions, technical decisions, and bug-fix invariants.

### 1.1 Status Vocabulary
| Status | Definition |
| :--- | :--- |
| `verified` | Automated test suite or manual UI check executed and passing on candidate (100% green). |
| `specified` | Acceptance criteria (AC) and test specifications (STS) fully defined in committed engineering contracts. |
| `in-progress` | Implementation or code review currently active on a dedicated feature branch. |
| `planned` | Allocated to a sprint; criteria and schema will be elaborated as that increment starts. |

> **Note on Test Counts:** At the assessed release `v1.0.0` (commit `dab5f19`) the regression suite stands at **151 of 151 passing across 23 test files**, with nothing skipped. The figure quoted in each row below is the suite size at the moment that requirement was verified, which is why earlier rows cite smaller totals; the progression is set out here. On `main` at release `v0.3.0` (commit `e75a306`) the suite stood at **112/112 passing tests across 15 test files**. `F-05` contributed 11 of those and `F-06` a further 14, each added as its own suite. The `TD-05` correction (`PR #63`) added a further 11 in one suite (`123/123` across 16 files). `F-09` (`PR #66`) adds 10 across `tests/unit/csv.test.ts` and `tests/api/reports-export.test.ts`, and `F-10` (Issue #50) adds 18 across five suites, bringing the figure to **151/151 passing tests across 23 test files**. `F-10` also adds three Playwright cases in `tests/e2e/viewport-audit.spec.ts`, which `npm test` does not count because `vitest.config.ts` excludes `tests/e2e`; they run under `npm run test:e2e` and on every pull request in CI. The 87/87 across 13 files quoted before `F-05` merged was the Sprint 1 and `F-08` baseline both were measured against.

---

## 2. Requirement -> Feature -> Sprint -> Verification

### 2.1 Functional Requirements

| Requirement | Feature | Sprint | Acceptance Criteria | Tests | Status |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `FR-01` Sign in and sign out | `F-01` | 1 | `AC-01` .. `AC-04` | `TEST-01` .. `TEST-04` | `verified` (112/112 suite, PR #6) |
| `FR-02` Create request with line items | `F-02` | 1 | `AC-10` .. `AC-15`, `AC-19`, `AC-19b` | `TEST-10` .. `TEST-15`, `TEST-19`, `TEST-19b` | `verified` (112/112 suite, PR #8) |
| `FR-03` Submit to named reviewer | `F-02` | 1 | `AC-16` .. `AC-18`, `AC-18b` .. `AC-18e` | `TEST-16`, `TEST-17`, `TEST-18`, `TEST-18b`, `TEST-18c`, `TEST-18d` | `verified` (400 `SELF_ASSIGNMENT` under `DEC-02 v2.0`, PR #42, #44) |
| `FR-04` Reviewer sees assigned requests | `F-03` | 1 | `AC-20` .. `AC-29` | `TEST-20` .. `TEST-29`, plus `TEST-20b`, `TEST-23b` and `TEST-28b` .. `TEST-28g` | `verified` (112/112 suite, PR #11) |
| `FR-05` Approve or reject with reason | `F-04` | 1 | `AC-30`, `AC-35`, `AC-36` | `TEST-30` .. `TEST-30c`, `TEST-35`, `TEST-35b`, `TEST-36`, `TEST-E2E-02` | `verified` (Reason mandatory for both outcomes, PR #14) |
| `FR-06` Return and resubmission workflow | `F-05` | 2 | `AC-50` .. `AC-59` | `TEST-50` .. `TEST-59` | `verified` (11 tests pass in `tests/api/request-return-resubmit.test.ts`, with `AC-58` carried by the existing `TEST-15`; contract `docs/sprints/sprint-2/F-05-return-resubmit.md`, Issue #45, merged in PR #54) |
| `FR-07` Second stage approval for high amounts | `F-06` | 2 | `AC-60` .. `AC-69` | `TEST-60` .. `TEST-69`, plus `TEST-60b`, `TEST-62b`, `TEST-66b`, `TEST-67b` | `verified` (14 tests pass in `tests/api/requests-second-approval.test.ts`; `TEST-69b` is the manual interface check the contract specifies; threshold strictly `> 50,000.00 THB` under `DEC-08`) |
| `FR-08` Multi-criteria search, filter, and pagination | `F-07` | 2 | `AC-70` .. `AC-77` | `TEST-70` .. `TEST-76b`, `TEST-78`, `TEST-79` | `verified` (10/10 tests pass; UI filters verified, PR #41, #44) |
| `FR-09` Department expense summaries and analytics | `F-08` | 3 | `AC-80` .. `AC-86` | `TEST-80` .. `TEST-85` | `verified` (6/6 tests pass; interactive UI dashboard at `/reports`; enforces `SR-04` Decimal accumulation, PR #46) |
| `FR-10` Financial report export (CSV/JSON) | `F-09` | 3 | `AC-90` .. `AC-96` | `TEST-90` .. `TEST-96` | `verified` (10 tests pass across `tests/unit/csv.test.ts` and `tests/api/reports-export.test.ts`; export UI controls on `/reports`, PR #66) |

### 2.2 Business Rules

| Rule | Feature | Sprint | Acceptance Criteria | Tests | Status |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `BR-01` No self-approval | `F-04` | 1 | `AC-31`, `AC-38` | `TEST-31`, `TEST-38`, `TEST-39c` | `verified` (403 `SELF_APPROVAL` enforced) |
| `BR-02` Valid state transitions only | `F-04` | 1 | `AC-32` | `TEST-32`, `TEST-32b`, `TEST-39e`, `TEST-39f` | `verified` (Terminal states immutable) |
| `BR-03` Immutable after submission | `F-02` | 1 | `AC-15` | `TEST-15` | `verified` (Edits refused once submitted) |
| `BR-04` Line item and total validation | `F-02` | 1 | `AC-11`, `AC-12` | `TEST-11`, `TEST-12` | `verified` (Line item <= 100,000 THB boundary) |
| `BR-05` Access isolation (read) | `F-02`, `F-03` | 1 | `AC-14`, `AC-21`, `AC-26`, `AC-27`, `AC-34` | `TEST-14`, `TEST-21`, `TEST-26`, `TEST-27`, `TEST-34` | `verified` (404 zero-knowledge privacy) |
| `BR-05` Access isolation (decide) | `F-04` | 1 | `AC-33` | `TEST-33`, `TEST-33b`, `TEST-39d` | `verified` (403 assigned reviewer only) |
| `BR-06` Sequential request numbering | `F-02` | 1 | `AC-10` | `TEST-10`, `TEST-10b` | `verified` (Prefix EXP-YYYYMM-XXXX) |
| `BR-07` Return requires explanatory reason | `F-05` | 2 | `AC-51`, `AC-52` | `TEST-51`, `TEST-52` | `verified` (both sides of the boundary are exercised: `TEST-51` at nine characters is refused, `TEST-52` at exactly ten is accepted. Approve and reject keep the 5 character rule) |
| `BR-08` Resubmission authorization | `F-05` | 2 | `AC-55`, `AC-57` | `TEST-55`, `TEST-57` | `verified` (only the original requester may edit and resubmit, and both transitions are written to `ApprovalHistory`) |
| `BR-09` Dual control threshold (> 50,000.00 THB) | `F-06` | 2 | `AC-60` .. `AC-63`, `AC-66`, `AC-67` | `TEST-60`, `TEST-60b`, `TEST-61`, `TEST-62`, `TEST-63`, `TEST-66`, `TEST-66b`, `TEST-67`, `TEST-67b` | `verified` (both sides of the boundary are exercised one satang apart, and the dual control refusals are 403 `FORBIDDEN` under the `DEC-06` order rather than a new error code) |
| `BR-10` Financial export role restriction | `F-09` | 3 | `AC-91` | `TEST-91` | `verified` (Reviewer only; 403 `FORBIDDEN` on requester enforced and `DRAFT` excluded per `DEC-09` in `tests/api/reports-export.test.ts`, PR #66) |

### 2.3 Non-Functional Requirements & Cross-Cutting Responsibilities

| Requirement | Scope | Sprint | Acceptance Criteria | Verification Method | Status |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `NFR-01` Passwords hashed with bcrypt | `F-01` | 1 | Measured directly by the `NFR-01` unit check rather than through an acceptance criterion | Automated test asserts `$2a$` or `$2b$` prefix | `verified` (112/112 suite) |
| `NFR-02` Unauthenticated access refused | `SR-01` | 1 | `AC-04`, `AC-23`, `AC-37`, `AC-80` | Automated tests verify 401 on protected routes | `verified` (112/112 suite) |
| `NFR-03` List endpoints respond under 500ms | `F-03`, `F-07` | 1, 2 | `AC-29`, and `TEST-79` for `F-07`, which measures `NFR-03` directly rather than through an acceptance criterion | Vitest timer assertions against seeded DB | `verified` (112/112 suite) |
| `NFR-04` Responsive layout (mobile/tablet/desktop) | `F-10` | 3 | `AC-105` | `verified` (`TEST-105` measures `scrollWidth` against `clientWidth` on five screens at 375px, 768px and 1280px, and files the screenshots it asserts on) |
| `NFR-05` Sub-second aggregated analytics | `F-08` | 3 | `AC-86` | Vitest API execution time measured at 225ms | `verified` (PR #46) |
| `SR-01` Auth check order (401 -> 404 -> 403 -> 400) | Core | 1 | `AC-38` | Proven by `TEST-38`, `TEST-33b`, `TEST-34b`, `TEST-37b` | `verified` (Universal guard ordering) |
| `SR-02` Standard error envelope | Core | 1 | All negative AC | `{ success: false, error: { message, code } }` | `verified` (Universal error schema) |
| `SR-03` Append-only audit history | Core | 1 | `AC-30`, `AC-36` | `ApprovalHistory` rows created, never deleted | `verified` (Audit trail integrity) |
| `SR-04` Monetary precision (`Decimal(12,2)`) | Core | 1, 3 | `TEST-12`, `TEST-20b`, `TEST-84`, `TEST-85` | Prisma Decimal mapping; no float arithmetic in route handlers; strings end-to-end on wire | `verified` (PR #8, PR #11, PR #46 commit `484a4b3`) |
| `SR-05` Immutability of terminal audit trail | Core | 2 | `AC-30`, `AC-36`, `AC-57`, `AC-68` | `TEST-57`, `TEST-68` (append-only across F-05 and F-06 paths) | `verified` |

---

## 3. Detailed Acceptance Criteria to Test Mappings

### 3.1 Sprint 1 Features

#### `F-01` Authentication & Session Management (KaiDaoMuKrobb)
| AC | Test ID | Level | Test File | Result |
| :--- | :--- | :--- | :--- | :--- |
| `AC-01` Successful login: valid credentials answer 200 with the user id and set the session cookie | `TEST-01` | API | `tests/api/auth.test.ts` | `verified` |
| `AC-02` Invalid credentials rejection: a wrong password answers 400 `INVALID_CREDENTIALS` | `TEST-02` | API | `tests/api/auth.test.ts` | `verified` |
| `AC-03` Session logout: an authenticated logout clears the cookie, an unauthenticated one answers 401 | `TEST-03` | API | `tests/api/auth.test.ts` | `verified` |
| `AC-04` Unauthenticated access barrier (`NFR-02`): `GET /api/auth/me` with no cookie answers 401 `UNAUTHENTICATED` and carries no private data | `TEST-04` | API | `tests/api/auth.test.ts` | `verified` |
| `NFR-01` (supplementary) Passwords are stored as a bcrypt hash, prefix `$2a$` or `$2b$`, never as plaintext | `NFR-01` unit check | Unit | `tests/unit/auth.test.ts` | `verified` |

#### `F-02` Expense Request & Line Items (KaiDaoMuKrobb)
| AC | Test ID | Level | Test File | Result |
| :--- | :--- | :--- | :--- | :--- |
| `AC-10` Draft request creation: line items are stored, the `EXP` number is sequential and the total is set | `TEST-10` | API | `tests/api/request-crud.test.ts` | `verified` |
| `AC-10` (supplementary, `BR-06`) Concurrent creation allocates sequential numbers with no `P2002` collision | `TEST-10b` | API | `tests/api/request-crud.test.ts` | `verified` |
| `AC-11` Line items validation (`BR-04`): a zero or negative item amount answers 400 `VALIDATION_ERROR` | `TEST-11` | API | `tests/api/request-crud.test.ts` | `verified` |
| `AC-12` Authoritative server total calculation (`BR-04`): the server total matches the sum exactly at `Decimal` precision | `TEST-12` | API | `tests/api/request-crud.test.ts` | `verified` |
| `AC-13` Draft request modification: updating a `DRAFT` replaces the line items and recalculates the total | `TEST-13` | API | `tests/api/request-crud.test.ts` | `verified` |
| `AC-14` Access isolation on edit (`DEC-03`, `BR-05`): a non-owner updating a request answers 404 `NOT_FOUND` | `TEST-14` | API | `tests/api/request-crud.test.ts` | `verified` |
| `AC-15` Immutability after submission (`BR-03`): updating a non-`DRAFT` answers 400 `IMMUTABLE_AFTER_SUBMIT` | `TEST-15` | API | `tests/api/request-crud.test.ts` | `verified` |
| `AC-16` Successful submission and history audit: the status becomes `SUBMITTED` and an `ApprovalHistory` row is written | `TEST-16` | API | `tests/api/request-crud.test.ts` | `verified` |
| `AC-17` Reviewer designation requirement at submission: submitting with no reviewer id answers 400 `VALIDATION_ERROR` | `TEST-17` | API | `tests/api/request-crud.test.ts` | `verified` |
| `AC-18` Self-assignment refused at submit (`DEC-02 v2.0`): 400 `SELF_ASSIGNMENT` | `TEST-18` | API | `tests/api/request-crud.test.ts` | `verified` |
| `AC-18b` Assigned reviewer role enforcement: a named account without the `REVIEWER` role answers 400 `VALIDATION_ERROR` | `TEST-18b` | API | `tests/api/request-crud.test.ts` | `verified` |
| `AC-18c` Reviewers list constrained to reviewer accounts: `GET /api/reviewers` returns only accounts holding `REVIEWER` | `TEST-18c` | API | `tests/api/request-crud.test.ts` | `verified` |
| `AC-18d` Submission to a different reviewer is unaffected and still succeeds | `TEST-18d` | API | `tests/api/request-crud.test.ts` | `verified` (`DEC-02 v2.0`) |
| `AC-18e` Submission form prevents the selection: the reviewer dropdown omits the signed-in user | Manual UI check | UI | `src/app/requests/new/page.tsx` on the running app | `verified` |
| `AC-19` Requester personal requests query: `GET /api/requests` returns only the caller's own requests | `TEST-19` | API | `tests/api/request-crud.test.ts` | `verified` |
| `AC-19b` Reviewer retains visibility of decided requests: a decided request does not vanish from the list | `TEST-19b` | API | `tests/api/request-crud.test.ts` | `verified` |
| `AC-10` .. `AC-19` end to end: the requester journey from creation to submission | `TEST-E2E-01` | E2E | `tests/e2e/requester-journey.spec.ts` | `verified` (Playwright) |

#### `F-03` Reviewer Dashboard & Assigned View (siripitch-c)
| AC | Test ID | Level | Test File | Result |
| :--- | :--- | :--- | :--- | :--- |
| `AC-20` A reviewer sees a `SUBMITTED` request assigned to them | `TEST-20` | API | `tests/api/requests-list.test.ts` | `verified` |
| `AC-20` (supplementary, `DEC-04`, `SR-04`) The list serialises money as a string, never a number | `TEST-20b` | API | `tests/api/requests-list.test.ts` | `verified` |
| `AC-21` A reviewer does not see a request assigned to a different reviewer | `TEST-21` | API | `tests/api/requests-list.test.ts` | `verified` |
| `AC-22` A reviewer sees both the request they raised themselves and the one assigned to them | `TEST-22` | API | `tests/api/requests-list.test.ts` | `verified` |
| `AC-23` Without a session the list answers 401 `UNAUTHENTICATED` and carries no request data | `TEST-23` | API | `tests/api/requests-list.test.ts` | `verified` |
| `AC-23` (supplementary) The detail endpoint answers 401 with no request data when no session is sent | `TEST-23b` | API | `tests/api/requests-detail.test.ts` | `verified` |
| `AC-24` The assigned reviewer gets 200 with `items` and `history` present | `TEST-24` | API | `tests/api/requests-detail.test.ts` | `verified` |
| `AC-25` The owner gets 200 for the request they raised | `TEST-25` | API | `tests/api/requests-detail.test.ts` | `verified` |
| `AC-26` A reviewer who is not the assigned one gets 404 `NOT_FOUND`, not 403 | `TEST-26` | API | `tests/api/requests-detail.test.ts` | `verified` |
| `AC-27` An id that exists nowhere answers identically to an unauthorised one | `TEST-27` | API | `tests/api/requests-detail.test.ts` | `verified` (Zero-knowledge) |
| `AC-28` An empty queue shows the empty-state message and renders no rows | `TEST-28` | UI | `tests/unit/dashboard-empty.test.tsx` | `verified` |
| `AC-28` (supplementary) A non-empty queue shows the rows and not the empty-state message | `TEST-28b` | UI | `tests/unit/dashboard-empty.test.tsx` | `verified` |
| `AC-28` (supplementary, `DEC-04`) The total renders exactly as the API sends it, cents included | `TEST-28c` | UI | `tests/unit/dashboard-empty.test.tsx` | `verified` |
| `FR-04` (supplementary) A `SUBMITTED` request assigned to the reviewer is in the queue | `TEST-28d` | Unit | `tests/unit/review-queue.test.ts` | `verified` |
| `FR-04` (supplementary) A request the reviewer has already decided leaves the queue | `TEST-28e` | Unit | `tests/unit/review-queue.test.ts` | `verified` |
| `FR-04` (supplementary) Requests assigned elsewhere, or raised by the reviewer, are not in the queue | `TEST-28f` | Unit | `tests/unit/review-queue.test.ts` | `verified` |
| `FR-04` (supplementary) A mixed list keeps only the rows that qualify, and keeps their order | `TEST-28g` | Unit | `tests/unit/review-queue.test.ts` | `verified` |
| `AC-29` The list answers within 500 ms after one warm-up call (`NFR-03`) | `TEST-29` | API | `tests/api/requests-list.test.ts` | `verified` |

#### `F-04` Approval Workflow & Business Rule Guards (siripitch-c)
| AC | Test ID | Level | Test File | Result |
| :--- | :--- | :--- | :--- | :--- |
| `AC-30` The assigned reviewer approves and the decision is recorded | `TEST-30` | API | `tests/api/review-success.test.ts` | `verified` |
| `AC-30` (supplementary, `DEC-04`, `SR-03`) The decision response keeps money as a string and carries the full history | `TEST-30b` | API | `tests/api/review-success.test.ts` | `verified` |
| `AC-31` Nobody decides a request they raised, even when assigned to themselves (`BR-01`): 403 `SELF_APPROVAL` | `TEST-31` | API | `tests/api/review-guards.test.ts` | `verified` |
| `AC-32` A request already decided cannot be decided again (`BR-02`): 400 `INVALID_TRANSITION` | `TEST-32` | API | `tests/api/review-guards.test.ts` | `verified` |
| `AC-32` (supplementary, `BR-02`) A `DRAFT` request cannot be decided either | `TEST-32b` | API | `tests/api/review-guards.test.ts` | `verified` |
| `AC-33` A reviewer who is not the assigned one may not decide (`BR-05`): 403 `FORBIDDEN` | `TEST-33` | API | `tests/api/review-guards.test.ts` | `verified` |
| `AC-33` (supplementary, `DEC-06`) An unrelated reviewer acting on a decided request gets 403, not 400 | `TEST-33b` | API | `tests/api/review-guards.test.ts` | `verified` |
| `AC-34` A requester reading a request raised by another requester gets 404 `NOT_FOUND` (`BR-05` read) | `TEST-34` | API | `tests/api/review-guards.test.ts` | `verified` |
| `AC-34` (supplementary) Deciding an id that does not exist answers 404 | `TEST-34b` | API | `tests/api/review-guards.test.ts` | `verified` |
| `AC-35` `REJECT` without a reason is refused: 400 `VALIDATION_ERROR` | `TEST-35` | API | `tests/api/review-guards.test.ts` | `verified` |
| `AC-35` (supplementary) An action that is none of `APPROVE`, `REJECT` or `RETURN` is refused | `TEST-35b` | API | `tests/api/review-guards.test.ts` | `verified` |
| `AC-36` The assigned reviewer rejects with a reason, and the reason is kept | `TEST-36` | API | `tests/api/review-success.test.ts` | `verified` |
| `AC-36` (supplementary, `FR-05`) An approval with no reason is refused, exactly like a rejection | `TEST-30c` | API | `tests/api/review-success.test.ts` | `verified` |
| `AC-37` Without a session the endpoint refuses and changes nothing: 401 `UNAUTHENTICATED` | `TEST-37` | API | `tests/api/review-guards.test.ts` | `verified` |
| `AC-37` (supplementary, `DEC-06`) With no session, a request that does not exist still answers 401 | `TEST-37b` | API | `tests/api/review-guards.test.ts` | `verified` |
| `AC-38` Invariant guard order (401 -> 404 -> 403 -> 400): failing `BR-01` and `BR-05` at once answers `SELF_APPROVAL`, not `FORBIDDEN` | `TEST-38` | API | `tests/api/review-guards.test.ts` | `verified` |
| `AC-39` An already approved request offers no decision controls | `TEST-39` | UI | `tests/unit/review-buttons.test.tsx` | `verified` |
| `AC-39` (success case) The assigned reviewer of a `SUBMITTED` request gets the comment field and both buttons | `TEST-39b` | UI | `tests/unit/review-buttons.test.tsx` | `verified` |
| `AC-39` (supplementary, `BR-01`) The person who raised the request gets no controls, even as the assigned reviewer | `TEST-39c` | UI | `tests/unit/review-buttons.test.tsx` | `verified` |
| `AC-39` (supplementary, `BR-05`) A reviewer who is not the assigned one gets no controls | `TEST-39d` | UI | `tests/unit/review-buttons.test.tsx` | `verified` |
| `AC-39` (supplementary, `BR-02`) A `REJECTED` request offers no controls either | `TEST-39e` | UI | `tests/unit/review-buttons.test.tsx` | `verified` |
| `AC-39` (supplementary) A `DRAFT` request offers nothing to decide to its assigned reviewer | `TEST-39f` | UI | `tests/unit/review-buttons.test.tsx` | `verified` |
| `AC-39` (supplementary) Before the session is known no controls are offered, so no button flashes at a stranger | `TEST-39g` | UI | `tests/unit/review-buttons.test.tsx` | `verified` |
| `AC-30`, `AC-36` end to end: the approval journey | `TEST-E2E-02` | E2E | `tests/e2e/approval-journey.spec.ts` | `verified` (Playwright) |

---

### 3.2 Sprint 2 Features

#### `F-07` Multi-Criteria Search, Filter & Pagination (KaiDaoMuKrobb)
| AC | Test ID | Level | Test File | Result |
| :--- | :--- | :--- | :--- | :--- |
| `AC-70` Filter claims by request status | `TEST-70` | API | `tests/api/requests-search-filter.test.ts` | `verified` |
| `AC-71` Filter claims by expense category | `TEST-71` | API | `tests/api/requests-search-filter.test.ts` | `verified` |
| `AC-72` Filter claims by creation date range | `TEST-72` | API | `tests/api/requests-search-filter.test.ts` | `verified` |
| `AC-73` Search by keyword over title, description, request number and requester name | `TEST-73` | API | `tests/api/requests-search-filter.test.ts` | `verified` |
| `AC-74` Pagination bounds and slicing, `pageSize` above 100 capped at 100 | `TEST-74` | API | `tests/api/requests-search-filter.test.ts` | `verified` |
| `AC-75` Combined multi-criteria filtering with `AND` semantics | `TEST-75` | API | `tests/api/requests-search-filter.test.ts` | `verified` |
| `AC-76` Strict access isolation under search and filter (`BR-05`), including the reviewer queue endpoint | `TEST-76`, `TEST-76b` | API | `tests/api/requests-search-filter.test.ts` | `verified` |
| `AC-70` .. `AC-74` Invalid query parameters refused with HTTP 400 | `TEST-78` | API | `tests/api/requests-search-filter.test.ts` | `verified` |
| `AC-77` Interactive search bar, filter badges and pagination controls on the UI | Manual UI Check | UI | Production `/requests` and `/reviewer/dashboard` | `verified` |
| `NFR-03` Filtered multi-criteria query answers within 500 ms | `TEST-79` | API | `tests/api/requests-search-filter.test.ts` | `verified` |

#### `F-05` Request Return & Resubmission Workflow (siripitch-c)
*Specification: `docs/sprints/sprint-2/F-05-return-resubmit.md` (Issue #45)*
| AC | Test ID | Level | Target Test File | Status |
| :--- | :--- | :--- | :--- | :--- |
| `AC-50` Assigned reviewer returns SUBMITTED request | `TEST-50` | API | `tests/api/request-return-resubmit.test.ts` | `verified` |
| `AC-51` Return requires non-empty comment >= 10 chars (BR-07) | `TEST-51` | API | `tests/api/request-return-resubmit.test.ts` | `verified` |
| `AC-52` Return reason exactly at boundary (10 chars) succeeds (BR-07) | `TEST-52` | API | `tests/api/request-return-resubmit.test.ts` | `verified` |
| `AC-53` Unassigned reviewer return refused with 403 (BR-05) | `TEST-53` | API | `tests/api/request-return-resubmit.test.ts` | `verified` |
| `AC-54` Editing reopened while RETURNED (BR-03 narrowed) | `TEST-54`, `TEST-54b` | API | `tests/api/request-return-resubmit.test.ts` | `verified` |
| `AC-55` Non-owner editing or reading returned claim gets 404 (BR-08) | `TEST-55` | API | `tests/api/request-return-resubmit.test.ts` | `verified` |
| `AC-56` Requester resubmits returned claim (RETURNED -> SUBMITTED) | `TEST-56`, `TEST-56b` | API | `tests/api/request-return-resubmit.test.ts` | `verified` |
| `AC-57` Resubmission writes accurate audit history row (RESUBMIT) (BR-08) | `TEST-57` | API | `tests/api/request-return-resubmit.test.ts` | `verified` |
| `AC-58` Editing submitted request refused, BR-03 preserved | `TEST-15` | API | `tests/api/request-crud.test.ts` | `verified` |
| `AC-59` Returning request not in SUBMITTED status refused (BR-02) | `TEST-59` | API | `tests/api/request-return-resubmit.test.ts` | `verified` |

#### `F-06` Second Stage Approval for High Amounts (siripitch-c)
*Specification: `docs/sprints/sprint-2/F-06-second-approval.md` (Issue #47)*
| AC | Test ID | Level | Target Test File | Status |
| :--- | :--- | :--- | :--- | :--- |
| `AC-60` A claim of exactly 50,000.00 stays on the single stage path | `TEST-60`, `TEST-60b` | API | `tests/api/requests-second-approval.test.ts` | `verified` |
| `AC-61` A claim above the boundary moves to PENDING_SECOND_APPROVAL | `TEST-61` | API | `tests/api/requests-second-approval.test.ts` | `verified` |
| `AC-62` The named second reviewer approves, and can read the claim | `TEST-62`, `TEST-62b` | API | `tests/api/requests-second-approval.test.ts` | `verified` |
| `AC-63` The first reviewer cannot approve twice, 403 FORBIDDEN under DEC-06 | `TEST-63` | API | `tests/api/requests-second-approval.test.ts` | `verified` |
| `AC-64` Rejection at the second stage moves the claim to REJECTED | `TEST-64` | API | `tests/api/requests-second-approval.test.ts` | `verified` |
| `AC-65` The requester cannot approve at either stage, 403 SELF_APPROVAL | `TEST-65` | API | `tests/api/requests-second-approval.test.ts` | `verified` |
| `AC-66` A high value approval must name a second reviewer, who must hold REVIEWER | `TEST-66`, `TEST-66b` | API | `tests/api/requests-second-approval.test.ts` | `verified` |
| `AC-67` Neither the first reviewer nor the requester may be named | `TEST-67`, `TEST-67b` | API | `tests/api/requests-second-approval.test.ts` | `verified` |
| `AC-68` Both stages are written to the audit trail | `TEST-68` | API | `tests/api/requests-second-approval.test.ts` | `verified` |
| `AC-69` The queue rule holds for the second reviewer alone | `TEST-69` | Unit | `src/lib/review-queue.ts` via `tests/api/requests-second-approval.test.ts`. The helper is not imported by any source file, so this proves the rule and not the screen | `verified` |
| `AC-69` The second reviewer completes the journey on screen | `TEST-69b` | UI | Manual check, dated evidence in `docs/evidence/` | `verified` |

---

### 3.3 Sprint 3 Features

#### `F-08` Department Expense Summaries & Analytics (KaiDaoMuKrobb)
*Implementation & Test Suite: PR #46 (Commit `484a4b3`)*
| AC | Test ID | Level | Test File | Result |
| :--- | :--- | :--- | :--- | :--- |
| `AC-80` Unauthenticated request returns 401 UNAUTHENTICATED | `TEST-80` | API | `tests/api/reports.test.ts` | `verified` |
| `AC-81` Requester role returns 403 FORBIDDEN | `TEST-81` | API | `tests/api/reports.test.ts` | `verified` |
| `AC-82` Reviewer receives 200 OK with summary analytics payload | `TEST-82` | API | `tests/api/reports.test.ts` | `verified` |
| `AC-83` Authoritative aggregation from APPROVED claims only (exact delta 70,000.00 THB over 3 claims) | `TEST-83` | API | `tests/api/reports.test.ts` | `verified` |
| `AC-84` Department totals accumulated via Prisma.Decimal and returned as formatted strings | `TEST-84` | API | `tests/api/reports.test.ts` | `verified` (`SR-04`) |
| `AC-85` Category breakdown percentage calculation and monthly totals structure | `TEST-85` | API | `tests/api/reports.test.ts` | `verified` |
| `AC-86` Interactive analytics dashboard at `/reports` with KPI cards and breakdowns | Manual UI Check | UI | Browser verification at `/reports` | `verified` |

#### `F-09` Financial Report Export (CSV/JSON) (KaiDaoMuKrobb)
*Specification: `docs/sprints/sprint-3/F-09-financial-export.md` (Issue #49). Implementation: PR #66*
| AC | Test ID | Level | Target Test File | Status |
| :--- | :--- | :--- | :--- | :--- |
| `AC-90` Unauthenticated export attempt returns 401 UNAUTHENTICATED | `TEST-90` | API | `tests/api/reports-export.test.ts` | `verified` |
| `AC-91` Requester access refused with 403 FORBIDDEN (BR-10) | `TEST-91`, `TEST-91b` | API | `tests/api/reports-export.test.ts` (`DEC-06` 400 validation also covered) | `verified` |
| `AC-92` Reviewer downloads CSV export with attachment headers | `TEST-92` | API | `tests/api/reports-export.test.ts` | `verified` |
| `AC-93` Date range and department parameters strictly scope exported rows | `TEST-93` | API | `tests/api/reports-export.test.ts` | `verified` |
| `AC-94` CSV RFC 4180 escaping & formula-injection neutralization handle commas, quotes, newlines, and leading operators | `TEST-94a`, `TEST-94b`, `TEST-94c` | Unit / API | `tests/unit/csv.test.ts`, `tests/api/reports-export.test.ts` | `verified` |
| `AC-95` JSON export returns structured array with attachment header | `TEST-95` | API | `tests/api/reports-export.test.ts` | `verified` |
| `AC-96` Zero matching records returns header-only CSV and empty JSON array | `TEST-96` | API | `tests/api/reports-export.test.ts` | `verified` |

#### `F-10` Hardening, Concurrency and Full Regression (siripitch-c)
*Specification: `docs/sprints/sprint-3/F-10-hardening-regression.md` (Issue #50)*

This table follows the acceptance criteria the contract states. The draft it replaces listed a
different `AC-100` .. `AC-104` set and cited `F-10-responsive-hardening.md`, a file that was never
committed; it was written before the contract was finalised and was never corrected. Where the two
disagree the committed contract is authoritative, because that is the artefact the implementation
and its tests were written against.

| AC | Test ID | Level | Target Verification Method | Status |
| :--- | :--- | :--- | :--- | :--- |
| `AC-100` A double click on Submit dispatches exactly one create | `TEST-100`, `TEST-100b`, `TEST-100c` | UI | `tests/unit/double-submit.test.tsx` | `verified` |
| `AC-101` A double click on a decision dispatches exactly one review | `TEST-101`, `TEST-101b`, `TEST-101c` | UI | `tests/unit/double-submit.test.tsx` | `verified` |
| `AC-102` Concurrent decisions on one claim: only the first is written | `TEST-102`, `TEST-102b`, `TEST-102c` | API | `tests/api/review-concurrency.test.ts` | `verified` |
| `AC-103` A render failure offers recovery rather than a blank screen | `TEST-103` .. `TEST-103d` | UI | `tests/unit/error-boundary.test.tsx` | `verified` |
| `AC-104` Empty and loading states are distinct and announced | `TEST-104a` .. `TEST-104e`, carried by `TEST-28`, `TEST-28b` | UI | `tests/unit/loading-skeleton.test.tsx`, `tests/unit/reports-loading.test.tsx`, `tests/unit/dashboard-empty.test.tsx` | `verified` |
| `AC-105` No horizontal overflow at 375px, 768px and 1280px | `TEST-105` | E2E / Manual UI | `tests/e2e/viewport-audit.spec.ts`, screenshots filed in `docs/evidence/ac-105/` | `verified` |
| `AC-106` The full regression suite runs green | `TEST-106` | Suite | `npm test`, 151/151 across 23 files, and on every pull request in CI | `verified` |

Section 2.1 item 6 of the contract is not an acceptance criterion but a pipeline requirement: the
Playwright journeys in `tests/e2e/` now run on every pull request from `.github/workflows/ci-docker.yml`,
against the built application rather than the development server.

### 3.4 Sprint 3 Defect Corrections

#### `TD-05` Orphaned Claim Reassignment (siripitch-c)
*Specification: `docs/sprints/sprint-3/TD-05-orphaned-claims.md` (Issue #62)*

Claims created before `DEC-02 v2.0` can name one account as both requester and assigned reviewer. The
guard order then refuses every caller: step 3 answers 403 `SELF_APPROVAL` to the owner under `BR-01`,
step 4 answers 403 `FORBIDDEN` to everyone else under `BR-05`. The cause is closed and these rows are
the remainder. No route, guard or component is modified, which is why the two refusals below have to
stay verified rather than change.

The statuses below record the behaviour of the correction, proven by its suite. They do not say on
their own that `TD-05` is closed. Closing it also required the correction to be run against the
deployed rows and both claims to be carried to a terminal status through the ordinary review
endpoint, which are items 4 and 5 of the contract's definition of done. Both were done on the
`v1.0.0` release and are recorded in the second table below.

| AC | Test ID | Level | Target Verification Method | Status |
| :--- | :--- | :--- | :--- | :--- |
| `AC-110` Both refusals hold and leave no side effect | `TEST-TD05-01`, `TEST-TD05-02` | API | `tests/api/orphaned-claim-reassignment.test.ts` | `verified` |
| `AC-111` The entitled slot for the claim's stage is reassigned | `TEST-TD05-03`, `TEST-TD05-03b` | Unit | Correction over `SUBMITTED` and `PENDING_SECOND_APPROVAL` orphans | `verified` |
| `AC-112` The reviewer named by the repair can decide the claim | `TEST-TD05-04` | API | Decision accepted with HTTP 200 after the repair | `verified` |
| `AC-113` One `REASSIGN` row records the correction and its operator | `TEST-TD05-05` | Unit | `ApprovalHistory` read back after the repair (`SR-03`) | `verified` |
| `AC-114` Claims out of scope and healthy claims are untouched | `TEST-TD05-06` | Unit | `DRAFT`, `RETURNED`, `APPROVED`, `REJECTED` and a healthy `SUBMITTED` claim | `verified` |
| `AC-115` A dry run reports the repair and writes nothing | `TEST-TD05-07` | Unit | Report compared against unchanged rows | `verified` |
| `AC-116` An orphan with no eligible candidate is reported, not forced | `TEST-TD05-08` | Unit | Candidate pool in which every member is excluded | `verified` |
| `AC-117` The candidate chosen is reproducible, not order dependent | `TEST-TD05-09` | Unit | Two eligible candidates supplied in reverse order | `verified` |
| `AC-118` A claim decided after the scan is reported, not overwritten (`BR-02`) | `TEST-TD05-10` | Unit | Conditional write driven from a row read before the claim changed | `verified` |

The deployed run, which completes items 4, 5 and 6 of the definition of done. Every step below ran
against the `v1.0.0` release on Cloud Run revision `expenseflow-00010-n8r`:

| Step | Evidence | Result |
| :--- | :--- | :--- |
| Dry run over every claim | Job execution `expenseflow-migrate-qzn62`, 4 Dec 2026 | 15 claims examined, 2 reported repairable, nothing written. `AC-115` on live rows |
| The two claims read before the correction | Job execution `expenseflow-migrate-xt8x2` | Each holds the same account as `requesterId` and `assignedReviewerId`, `secondReviewerId` null, status `SUBMITTED`, total 100.00 THB. The stuck condition of section 2.1 of the contract, on live rows |
| Correction scoped to those two claims | Job execution `expenseflow-migrate-lgfxf`, run with `--operator`, `--requests` and `--candidates` | 2 examined, 2 repaired, the first stage slot moved from the requester to `Carol Manager`. `AC-111` on live rows |
| `ApprovalHistory` read back | Job execution `expenseflow-migrate-llmtz` | Exactly one `REASSIGN` row per claim, its actor the operator supplied at run time, `SUBMITTED` on both sides, its comment naming `TD-05` and the reviewer. `AC-113` on live rows |
| Both claims decided through the ordinary review endpoint | `EXP-2026-0006` and `EXP-2026-0010` approved by `Carol Manager`, 5 Dec 2026 | Both reached `APPROVED`. The decision `AC-110` proves impossible before the correction is possible after it. `AC-112` on live rows |

`TD-05` is closed.

---

## 4. Verification Summary, Coverage & Explicit Gaps

### 4.1 Specification vs Verification Coverage

In accordance with Deliverable 2 section 3.4 and section 5, coverage distinguishes between **Specification Coverage** (requirements mapped to formal contracts) and **Execution Coverage** (requirements proven by executed, passing automated test suites).

| Category | Total Defined | Contract Specified | Executed & Verified | Specification Coverage | Execution Coverage |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Functional Requirements (FR)** | 10 | 10 | 10 (`FR-01` .. `FR-10`) | **100.0%** (10/10) | **100.0%** (10/10) |
| **Business Rules (BR)** | 11 | 11 | 11 (`BR-01` .. `BR-10`) | **100.0%** (11/11) | **100.0%** (11/11) |
| **Non-Functional Requirements (NFR)** | 5 | 5 | 5 (`NFR-01` .. `NFR-05`) | **100.0%** (5/5) | **100.0%** (5/5) |
| **System Responsibilities (SR)** | 5 | 5 | 5 (`SR-01` .. `SR-05`) | **100.0%** (5/5) | **100.0%** (5/5) |

### 4.2 Explicit Coverage Gaps & Deferred Verification

No verification remains deferred. The one entry this table carried, applying the `TD-05` correction
to the deployed database, was completed on the `v1.0.0` release: the correction ran as a Cloud Run
job on 4 December 2026 and both affected claims were decided through the ordinary review endpoint on
5 December 2026. Section 3 records that run, its job executions and its results.

---

## 5. Approved Scope & Architectural Changes (Change Register)

This register records every agreed scope modification, technical architectural decision, and defect correction throughout the project lifecycle.

| Date | ID | Category | Summary & Technical Rationale | Authority |
| :--- | :--- | :--- | :--- | :--- |
| 03 Nov 2026 | `DEC-07` | Scope Reduction | **Request Deletion Excluded from Scope:** Deleting requests removed from Sprint 1 scope. `BR-03` immutability is preserved via terminal state lifecycle. Eliminating the endpoint keeps rules falsifiable. | Team Agreement |
| 04 Nov 2026 | Realignment | Scope Clarification | **F-09 Formalized as Financial Report Export:** Aligned `F-09` with `FR-10` and `BR-10` from baseline SRS, replacing unnecessary department-scoped authorization. | Team Agreement |
| 03 Nov 2026 | `BR-04` | Validation Rule | **Mandatory Line Items:** Requests must contain at least one line item prior to submission, preventing zero-amount claims. | Team Agreement |
| 24 Nov 2026 | `DEC-02 v2.0` | Invariant Fix | **Refusal of Self-Assignment at Submission:** Submission with requester as assigned reviewer is refused with HTTP 400 `SELF_ASSIGNMENT`. Resolves Lab 6 UAT finding K-2 (orphan claim lock). | Approved by Course TA, Issue #39, PR #40, #42, #44 |
| 26 Nov 2026 | `DEF-01` | Controlled Defect | **Controlled Boundary Enforcement:** Line item amounts capped at 100,000.00 THB maximum boundary. Tested and proven via `TEST-11b`. | PR #38 |
| 27 Nov 2026 | `DEC-08` | Scope Revision | **BR-09 Dual Control Approval Threshold Calibration:** Calibrated high-value approval threshold to strictly `> 50,000.00 THB` (initial 10,000.00 THB was a Sprint 1 placeholder example). Ordinary operating expenditures (routine domestic travel, departmental supplies) routinely reach 10,000.00 to 50,000.00 THB; requiring dual executive approval for standard expenses creates an operational bottleneck without risk justification. Setting the threshold at `> 50,000.00 THB` enforces dual control for material non-routine expenditures while claims `<= 50,000.00 THB` complete review in a single stage. Status enum confirmed as `PENDING_SECOND_APPROVAL`. | Team Consultation, `docs/sprints/sprint-2/F-06-second-approval.md` |
| 01 Dec 2026 | `TD-05` | Defect Correction | **Orphaned Claim Reassignment:** Claims whose entitled reviewer slot is empty or holds their own requester are refused by every caller, because `BR-01` answers the owner and `BR-05` answers everyone else. Corrected by `scripts/reassign-orphaned-claims.ts`, a maintenance command that reassigns the slot for the claim's stage to an eligible reviewer and appends a `REASSIGN` row to `ApprovalHistory` so the correction is recorded rather than applied silently. No route, guard or component is modified: `DEC-02 v2.0` already closed the cause, and the two refusals remain verified by `TEST-TD05-01` and `TEST-TD05-02`. A Prisma migration was rejected as the wrong tool, since a row correction written as schema would run against every fresh database. The correction is specified and proven by `TEST-TD05-01` to `TEST-TD05-10`; applying it to the deployed rows was a separate step, completed on the `v1.0.0` release and recorded in section 3. | Issue #62, `docs/sprints/sprint-3/TD-05-orphaned-claims.md` |
| 03 Dec 2026 | `DEC-09` | Scope / Security Clarification | **Organization-Wide Role Scope for Financial Export (`FR-10` vs `BR-05`):** Row-level `BR-05` isolation restricts `/api/requests` and `/api/requests/:id` to the requester, assigned reviewer, or second reviewer. By contrast, financial reconciliation export (`GET /api/reports/export`) returns all qualifying organization-wide records to any `REVIEWER` under `BR-10` role control (`APPROVED` by default). To uphold `BR-05` privacy for unsubmitted claims, `DRAFT` is strictly excluded from exportable statuses (`400 VALIDATION_ERROR`). | PR #66, `docs/sprints/sprint-3/F-09-financial-export.md` |

---

## 6. Maintenance Protocol

1. **Atomic Commits:** Any change to requirements, business rules, or test specifications updates this file in the same pull request as the code or contract change.
2. **Result Synchronisation:** Test counts and pass statuses reflect full regression suite runs (`npm test`) on the latest candidate commit.
3. **Audit Trail:** Approved scope revisions, defect resolutions, and architectural decisions are logged in the project change register and reflected here without deleting prior history.
