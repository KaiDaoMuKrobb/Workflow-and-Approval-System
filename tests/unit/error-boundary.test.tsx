// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import ErrorBoundary from '../../src/app/error';

/**
 * F-10 - AC-103, the global error boundary.
 *
 * Next.js renders this file when a route segment throws while rendering. The
 * boundary is presentational, so what a user sees after a crash can be asserted
 * without provoking a real render failure: the component is handed the same two
 * props the framework passes it.
 *
 * Both directions are covered. The recovery control must exist, and pressing it
 * must actually call reset. A button that renders but recovers nothing would
 * pass a test that only looked for the button.
 */
describe('Feature F-10: Global error boundary (AC-103)', () => {
  // The boundary logs the exception on purpose. Left alone it writes a stack
  // trace into the CI output of a passing run, where it reads as a failure.
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  const crash = Object.assign(new Error('Prisma connection pool timeout at line 42'), {
    digest: 'a1b2c3d4',
  });

  it('TEST-103 / AC-103: a crash shows an alert and a recovery control, not a blank screen', () => {
    render(<ErrorBoundary error={crash} reset={() => {}} />);

    expect(screen.getByRole('alert')).toBeDefined();
    expect(screen.getByRole('button', { name: /try again/i })).toBeDefined();
    // Section 2.1 item 3 asks for a way back to the dashboard, so the target
    // is asserted and not only the presence of a link. `/` is the signed-out
    // landing page and leaves a signed-in user outside the application.
    const back = screen.getByRole('link', { name: /return home/i });
    expect(back.getAttribute('href')).toBe('/requests');
  });

  it('TEST-103b / AC-103: pressing Try Again calls reset, so the segment is re-rendered', () => {
    const reset = vi.fn();
    render(<ErrorBoundary error={crash} reset={reset} />);

    fireEvent.click(screen.getByRole('button', { name: /try again/i }));

    expect(reset).toHaveBeenCalledTimes(1);
  });

  it('TEST-103c (NFR-02): the raw exception text is never shown to the user', () => {
    // A stack or a Prisma message on screen tells an unauthenticated visitor
    // what the server runs and where it broke. The digest is enough to find the
    // same crash in the Cloud Run log.
    render(<ErrorBoundary error={crash} reset={() => {}} />);

    expect(screen.queryByText(/Prisma connection pool timeout/)).toBeNull();
    expect(screen.getByText(/a1b2c3d4/)).toBeDefined();
  });

  it('TEST-103d: an error carrying no digest still renders the recovery control', () => {
    // error.digest is absent in development and on errors thrown by the client,
    // so reading it must not be what decides whether the screen renders at all.
    render(<ErrorBoundary error={new Error('boom')} reset={() => {}} />);

    expect(screen.getByRole('alert')).toBeDefined();
    expect(screen.getByRole('button', { name: /try again/i })).toBeDefined();
  });
});
