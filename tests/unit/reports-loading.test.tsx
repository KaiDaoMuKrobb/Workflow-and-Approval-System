// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';

/**
 * F-10 - AC-104, loading told apart from empty.
 *
 * The analytics panels read `!data || data.byDepartment.length === 0`. Before
 * this feature that was also true while the first request was still in flight,
 * so a reviewer opening the page was told "No approved department claims found"
 * about a company whose figures had simply not arrived yet. An empty state that
 * can appear while loading is not an empty state, it is a wrong answer.
 */

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(''),
}));

import ReportsPage from '../../src/app/reports/page';

const REVIEWER = {
  id: 'user-carol',
  name: 'Carol Reviewer',
  role: 'REVIEWER',
  department: 'Finance',
};

const EMPTY_SUMMARY = {
  summary: { totalApprovedAmount: '0.00', totalApprovedClaims: 0, activeDepartmentCount: 0 },
  byDepartment: [],
  byCategory: [],
  monthlyTotals: [],
};

function ok(body: unknown) {
  return Promise.resolve({ ok: true, status: 200, json: async () => body } as Response);
}

describe('Feature F-10: Analytics loading state (AC-104)', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('TEST-104d / AC-104: while the summary is in flight the page shows a skeleton, not an empty result', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL) => {
        const url = String(input);
        if (url === '/api/auth/me') return ok({ success: true, data: { user: REVIEWER } });
        // The summary never answers, which is the whole window under test.
        return new Promise<Response>(() => {});
      })
    );

    render(<ReportsPage />);

    await waitFor(() => expect(screen.getByTestId('reports-loading-department')).toBeDefined());
    expect(screen.queryByText(/No approved department claims found/i)).toBeNull();
    expect(screen.getAllByRole('status').length).toBeGreaterThan(0);
  });

  it('TEST-104e / AC-104: once an empty summary arrives the empty state is shown and the skeleton is gone', async () => {
    // The success direction. A page that showed the skeleton forever would pass
    // the test above and never tell a reviewer that there is nothing to report.
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL) => {
        const url = String(input);
        if (url === '/api/auth/me') return ok({ success: true, data: { user: REVIEWER } });
        return ok({ success: true, data: EMPTY_SUMMARY });
      })
    );

    render(<ReportsPage />);

    await waitFor(() =>
      expect(screen.getByText(/No approved department claims found/i)).toBeDefined()
    );
    expect(screen.queryByTestId('reports-loading-department')).toBeNull();
  });
});
