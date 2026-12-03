# F-10: System Hardening, Concurrency & Full Regression

> **Feature Engineering Contract** : Sprint 3 : Owner: **siripitch-c (Siripitch Chaiyabutra)**  
> Target Branch: `staging`  
> Repository path: `docs/sprints/sprint-3/F-10-hardening-regression.md`  
> Reviewer: **KaiDaoMuKrobb (Pattarawadee Thanapoomthakul)**  
>
> Written before implementation as mandated by Deliverable 2 Handout Section 3.3.

---

## 1. Requirements & System Context

| Type | ID | Statement |
| :--- | :--- | :--- |
| NFR | `NFR-01` | Passwords hashed using bcrypt with salt rounds >= 10 |
| NFR | `NFR-02` | Unauthenticated requests receive HTTP 401 with zero entity leakage |
| NFR | `NFR-03` | Core API query latency responds within 500 ms on seeded dataset |
| NFR | `NFR-04` | Responsive layout across 3 screen widths (375px, 768px, 1280px) |
| BR | `BR-02` | A terminal claim is immutable, so one claim carries exactly one decision |

> Version 1.0 of this contract numbered concurrency and duplicate-submit prevention `NFR-04` and the
> responsive layout `NFR-05`. `docs/features.md` and `docs/traceability.md` both map `NFR-04` to the
> responsive layout and `NFR-05` to the `F-08` analytics latency target, and `NFR-05` is already
> `verified` under that meaning. The table above follows them. Duplicate-submit and concurrency
> prevention keep their acceptance criteria and their tests; what they lose is an identifier that was
> only ever used here. The rule they protect is `BR-02`.

---

## 2. Scope & Behavioral Specification

### 2.1 Functional Capabilities
`F-10` hardens the ExpenseFlow application across resilience, concurrency, and accessibility before final release:
1. **Duplicate Submit Protection (Double-Click Debounce):** Disables submit and decision buttons immediately upon first click. Prevents race conditions and duplicate HTTP requests when a user double-clicks.
2. **Database Concurrency Protection:** Utilizes optimistic locking or status checks in Prisma transactions so concurrent review decisions on the same claim do not produce corrupted histories.
3. **Global Error Boundaries:** Catches unexpected client-side rendering crashes, displaying a recovery button to return to the dashboard rather than a white screen.
4. **Empty and Loading States:** Every list and queue component renders distinct, accessible empty states (e.g. "No claims pending your review") and loading skeleton bars.
5. **Multi-Viewport Responsiveness:** Ensures table scrolling, sticky headers, and modal dialogs render properly on mobile (375px), tablet (768px), and desktop (1280px).
6. **Automated CI Browser Smoke Tests:** Configures headless Playwright smoke tests in GitHub Actions (`ci-docker.yml`), executing on every PR to verify critical user journeys.

---

## 3. Layer Specifications

### 3.1 Client Layer
- Form buttons implement `isSubmitting` state tracking.
- Next.js `error.tsx` boundary wraps page routes.
- Tailwind CSS responsive utilities (`sm:`, `md:`, `lg:`) applied to tables and forms.

### 3.2 Server Layer
- Review and submit routes enforce strict status precondition checks inside Prisma transactions.
- Concurrent updates returning state mismatch respond with HTTP 409 `CONFLICT` or HTTP 400 `IMMUTABLE_AFTER_SUBMIT`.

---

## 4. Acceptance Criteria (AC)

- **`AC-100` (Double-Click Prevention on Submit):**  
  *Given* a user submitting an expense claim  
  *When* the user double-clicks the submit button rapidly  
  *Then* the button disables immediately upon the first click, and only one HTTP POST request is dispatched.

- **`AC-101` (Double-Click Prevention on Review Decision):**  
  *Given* a reviewer deciding a claim  
  *When* the Approve or Reject button is clicked  
  *Then* decision buttons enter loading state immediately, preventing duplicate decision dispatch.

- **`AC-102` (Concurrent Review Race Condition Guard):**  
  *Given* two simultaneous decision requests on the same claim  
  *When* evaluated by the backend  
  *Then* only the first request succeeds; the second receives HTTP 400 `IMMUTABLE_AFTER_SUBMIT` or 409 `CONFLICT`.

- **`AC-103` (Global Error Boundary Recovery):**  
  *Given* an unexpected client-side exception during rendering  
  *When* caught by the React error boundary  
  *Then* user sees a graceful error alert with a "Try Again" or "Return Home" button.

- **`AC-104` (Empty State Rendering):**  
  *Given* a user with zero expense claims or an empty review queue  
  *When* visiting `/requests` or `/reviewer/dashboard`  
  *Then* user sees an informative empty state illustration and action button rather than broken tables.

- **`AC-105` (Responsive Layout at 375px, 768px, 1280px):**  
  *Given* viewing the application on mobile, tablet, or desktop  
  *When* resizing the browser viewport  
  *Then* navigation, tables, and forms adapt without horizontal overflow or overlapping text.

- **`AC-106` (Full Regression Suite Green):**  
  *Given* the complete codebase across Sprints 1, 2, and 3  
  *When* running the automated test suite  
  *Then* 100% of unit, API, and E2E tests pass with zero failures.

---

## 5. Software Test Specification (STS)

| Test ID | AC | Level | Description | Expected Outcome |
| :--- | :--- | :--- | :--- | :--- |
| **`TEST-100`** | `AC-100` | UI | Submit button debounce on double click | Only 1 request sent; button disabled |
| **`TEST-100b`** | `AC-100` | UI | Submit stays disabled while the create is in flight | Both form buttons disabled before the answer |
| **`TEST-100c`** | `AC-100` | UI | A click the form itself refuses | Nothing dispatched, button still usable |
| **`TEST-101`** | `AC-101` | UI | Decision buttons debounce during review | Only 1 request sent |
| **`TEST-101b`** | `AC-101` | UI | Every decision control locks together | Approve, Reject and the comment box all disabled |
| **`TEST-101c`** | `AC-101` | UI | A decision refused for a missing reason | Nothing dispatched, controls still usable |
| **`TEST-102`** | `AC-102` | API | Concurrent decision collision check | One 200, one 400 or 409, one history row |
| **`TEST-102b`** | `AC-102` | API | A decision after the claim is terminal | Refused, nothing written |
| **`TEST-102c`** | `AC-102` | API | Concurrent decisions on different claims | Both succeed |
| **`TEST-103`** | `AC-103` | UI | Error boundary recovery fallback render | Alert and recovery controls rendered |
| **`TEST-103b`** | `AC-103` | UI | Try Again calls reset | The segment is re-rendered |
| **`TEST-103c`** | `AC-103` | UI | The raw exception text is withheld | Only the digest is shown |
| **`TEST-103d`** | `AC-103` | UI | An error carrying no digest | Recovery control still rendered |
| **`TEST-104a`** | `AC-104` | UI | Loading placeholder announced as a status | Status role with a readable label |
| **`TEST-104b`** | `AC-104` | UI | Placeholder bars kept out of the accessibility tree | Bars marked aria-hidden |
| **`TEST-104c`** | `AC-104` | UI | Placeholder length follows the rows asked for | Row count matches |
| **`TEST-104d`** | `AC-104` | UI | Analytics in flight | Skeleton shown, empty message withheld |
| **`TEST-104e`** | `AC-104` | UI | Analytics answered with nothing | Empty message shown, skeleton gone |
| **`TEST-105`** | `AC-105` | E2E | Viewport rendering across 3 breakpoints | No horizontal overflow on any screen; screenshots filed |
| **`TEST-106`** | `AC-106` | Suite | Full regression test suite execution | All tests pass (0 failures) |

Each acceptance criterion carries at least one case in the direction that must succeed, not only the
refusal. A suite built from refusals alone reports green while the feature it guards is broken, which
is how three defects reached review earlier in this project.

---

## 6. Definition of Done (DoD)
1. Contract reviewed and approved by peer engineer.
2. Verified against non-functional requirements (`NFR-01` to `NFR-05`).
3. Automated regression suite green before final release.

---

## 7. Revision History
| Version | Date | Author | Summary of Changes |
| :--- | :--- | :--- | :--- |
| 1.0 | 25 Nov 2026 | siripitch-c | Initial contract specification for `F-10` Responsive Hardening & Regression before implementation. |
| 1.1 | 26 Nov 2026 | siripitch-c | Detailed multi-viewport breakpoint specifications (375px, 768px, 1280px) and debounce invariants under `NFR-01` to `NFR-04`. |
| 1.2 | 03 Dec 2026 | siripitch-c | Aligned the `NFR-04` and `NFR-05` identifiers with `docs/features.md`. Expanded the STS with the success-direction cases and the variants each criterion needed. Recorded that `AC-101` and `AC-102` were already implemented before this issue opened but carried no test. |
| 1.3 | 03 Dec 2026 | siripitch-c | `TEST-105` is automated after all. Horizontal overflow is one measurement per screen, so `tests/e2e/viewport-audit.spec.ts` asserts it at all three widths and files the screenshots it asserts on; a reader still looks at those for overlap and spacing, which no assertion judges. The audit found one defect: the claim list header was 56px wider than a 375px viewport and the control pushed off the right edge was Sign out, so on a phone there was no way to end the session. Fixed by hiding the role badge and the queue label below 640px. The queue table header was also made sticky, which section 2.1 item 5 asks for and no table had. |
| 1.4 | 03 Dec 2026 | siripitch-c | The sticky queue header added in 1.3 did not stick. The wrapper carried `overflow-x-auto`, and setting overflow on one axis makes the other compute to `auto`, so the wrapper, not the window, was the scrollport the header stuck inside. It had no height, so it never scrolled and the header left the top of the window with the page. Measured in a browser: with the wrapper capped the header holds at the top of its box, without the cap it moves pixel for pixel with the scroll. Fixed by capping the wrapper at `70vh` and letting it scroll on both axes. No automated test covers this: jsdom has no layout engine, and the seeded queue is two rows, which is shorter than any viewport and cannot be scrolled. It is a manual check on a queue long enough to scroll. Section 2.1 item 3 asks the error boundary for a way back to the dashboard, and its second control pointed at `/`, the signed-out landing page, which leaves a signed-in user outside the application. It keeps the name `AC-103` gives it and now points at `/requests`, the screen both roles land on, which sends an expired session to the login page. The test asserts the target and not only that a link is present. |
