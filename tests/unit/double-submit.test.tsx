// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';

/**
 * F-10 - AC-100 and AC-101, duplicate submit protection.
 *
 * A claim is created by POST /api/requests and decided by POST
 * /api/requests/:id/review. Neither request is idempotent: a second one creates
 * a second claim, or writes a second ApprovalHistory row against a decision
 * that was already taken. The screen is what has to stop it, because by the
 * time both requests reach the server the damage is a database write.
 *
 * Each test counts the requests that actually left the component, which is the
 * only thing AC-100 and AC-101 assert. A disabled attribute is checked as well,
 * since that is what a reviewer sees.
 */

const push = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace: vi.fn(), refresh: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(''),
}));

import NewRequestPage from '../../src/app/requests/new/page';
import ReviewDecisionPanel, { ReviewTarget } from '../../src/components/ReviewDecisionPanel';

const ALICE = 'user-alice';
const CAROL = 'user-carol';

function jsonResponse(body: unknown, ok = true) {
  return Promise.resolve({
    ok,
    status: ok ? 200 : 500,
    json: async () => body,
  } as Response);
}

/** A request that is in flight and has not answered yet, which is exactly the
 *  window a second click falls into. */
function neverResolves() {
  return new Promise<Response>(() => {});
}

describe('Feature F-10: Duplicate submit protection (AC-100, AC-101)', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  describe('AC-100: creating a claim', () => {
    let creates: number;

    beforeEach(() => {
      creates = 0;
      vi.stubGlobal(
        'fetch',
        vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
          const url = String(input);
          if (url === '/api/auth/me') {
            return jsonResponse({ success: true, data: { user: { id: ALICE } } });
          }
          if (url === '/api/reviewers') {
            return jsonResponse({
              success: true,
              data: {
                reviewers: [
                  {
                    id: CAROL,
                    name: 'Carol Reviewer',
                    email: 'carol@expenseflow.test',
                    role: 'REVIEWER',
                    department: 'Finance',
                  },
                ],
              },
            });
          }
          if (url === '/api/requests' && init?.method === 'POST') {
            creates += 1;
            return neverResolves();
          }
          return jsonResponse({ success: false }, false);
        })
      );
    });

    async function renderFilledForm() {
      render(<NewRequestPage />);

      // The form only appears once /api/auth/me and /api/reviewers have answered.
      const title = await screen.findByPlaceholderText(/Client Onsite Workshop Travel/i);
      fireEvent.change(title, { target: { value: 'Client visit travel, December' } });
      fireEvent.change(screen.getByPlaceholderText('0.00'), { target: { value: '1500' } });
      fireEvent.change(screen.getByPlaceholderText(/Train Ticket/i), {
        target: { value: 'Return train fare' },
      });

      return screen.getByRole('button', { name: /submit claim for review/i });
    }

    it('TEST-100 / AC-100: a double click on Submit dispatches exactly one create', async () => {
      const submit = await renderFilledForm();

      fireEvent.click(submit);
      fireEvent.click(submit);

      await waitFor(() => expect(creates).toBe(1));
      expect(creates).toBe(1);
    });

    it('TEST-100b / AC-100: the button is disabled from the first click, not after the answer', async () => {
      const submit = await renderFilledForm();

      fireEvent.click(submit);

      // The request above never answers, so anything still enabled here stays
      // clickable for as long as the server takes.
      await waitFor(() => expect((submit as HTMLButtonElement).disabled).toBe(true));
      const saveDraft = screen.getByRole('button', { name: /save draft/i }) as HTMLButtonElement;
      expect(saveDraft.disabled).toBe(true);
    });

    it('TEST-100c: a form that fails validation dispatches nothing and leaves the button usable', async () => {
      // The success direction of the same guard. A page that disabled the button
      // on every click, valid or not, would pass the two tests above and leave a
      // user with a dead screen after one mistake.
      render(<NewRequestPage />);
      const submit = await screen.findByRole('button', { name: /submit claim for review/i });

      fireEvent.click(submit);

      await waitFor(() => expect(screen.getByRole('alert')).toBeDefined());
      expect(creates).toBe(0);
      expect((submit as HTMLButtonElement).disabled).toBe(false);
    });
  });

  describe('AC-101: deciding a claim', () => {
    const submittedToCarol: ReviewTarget = {
      id: 'req-1',
      status: 'SUBMITTED',
      requesterId: ALICE,
      assignedReviewerId: CAROL,
      totalAmount: '1500.00',
    };

    let decisions: number;

    beforeEach(() => {
      decisions = 0;
      vi.stubGlobal(
        'fetch',
        vi.fn((input: RequestInfo | URL) => {
          const url = String(input);
          if (url.endsWith('/review')) {
            decisions += 1;
            return neverResolves();
          }
          return jsonResponse({ success: true, data: { reviewers: [] } });
        })
      );
    });

    it('TEST-101 / AC-101: a double click on Approve dispatches exactly one decision', async () => {
      render(<ReviewDecisionPanel request={submittedToCarol} viewerId={CAROL} />);

      fireEvent.change(screen.getByTestId('review-comment'), {
        target: { value: 'Receipts match the claim.' },
      });

      const approve = screen.getByRole('button', { name: /approve/i });
      fireEvent.click(approve);
      fireEvent.click(approve);

      await waitFor(() => expect(decisions).toBe(1));
      expect(decisions).toBe(1);
    });

    it('TEST-101b / AC-101: every decision control is disabled while one is in flight', async () => {
      render(<ReviewDecisionPanel request={submittedToCarol} viewerId={CAROL} />);

      fireEvent.change(screen.getByTestId('review-comment'), {
        target: { value: 'Receipts match the claim.' },
      });
      fireEvent.click(screen.getByRole('button', { name: /approve/i }));

      // Rejecting a claim that is already being approved is the same race as
      // approving it twice, so Reject has to go down with Approve.
      await waitFor(() =>
        expect(
          (screen.getByRole('button', { name: /approve/i }) as HTMLButtonElement).disabled
        ).toBe(true)
      );
      const reject = screen.getByRole('button', { name: /reject/i }) as HTMLButtonElement;
      expect(reject.disabled).toBe(true);
      expect((screen.getByTestId('review-comment') as HTMLTextAreaElement).disabled).toBe(true);
    });

    it('TEST-101c: a decision refused for a missing reason dispatches nothing and leaves the controls usable', async () => {
      // The success direction again: the guard must not fire on a click the
      // component itself turned away before any request was made.
      render(<ReviewDecisionPanel request={submittedToCarol} viewerId={CAROL} />);

      const approve = screen.getByRole('button', { name: /approve/i });
      fireEvent.click(approve);

      await waitFor(() => expect(screen.getByTestId('review-error')).toBeDefined());
      expect(decisions).toBe(0);
      expect((approve as HTMLButtonElement).disabled).toBe(false);
    });
  });
});
