'use client';

import { useEffect } from 'react';
import Link from 'next/link';

/**
 * F-10 - AC-103. The route segment error boundary.
 *
 * Next.js renders this in place of the segment that threw, keeping the layout
 * mounted. Without it a render failure leaves a blank page with no way forward
 * except the browser back button.
 *
 * The exception text is deliberately not on screen. A stack or a Prisma message
 * tells a visitor what the server runs and where it broke, which NFR-02 refuses
 * for the API and which is no more acceptable here. error.digest is the hash
 * Next.js also writes to the server log, so support can find the same crash
 * from what the user reports.
 */
export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Server side this is already logged by Next.js. Client side nothing else
    // records it, and a crash nobody can read is a crash nobody can fix.
    console.error('Unhandled rendering error:', error);
  }, [error]);

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div
        role="alert"
        data-testid="error-boundary"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm text-center"
      >
        <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-full bg-rose-50">
          <svg
            className="h-6 w-6 text-rose-600"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={2}
            stroke="currentColor"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 9v3.75m0 3.75h.008M10.34 3.94l-7.3 12.63A1.5 1.5 0 0 0 4.34 19h15.32a1.5 1.5 0 0 0 1.3-2.43l-7.3-12.63a1.5 1.5 0 0 0-2.6 0Z"
            />
          </svg>
        </div>

        <h1 className="text-lg font-semibold text-slate-900">Something went wrong</h1>
        <p className="mt-2 text-sm text-slate-600">
          This page could not be displayed. Your claims and approvals are unaffected.
        </p>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
          >
            Try Again
          </button>
          {/* Section 2.1 item 3 asks for a way back to the dashboard. "/" is the
              signed-out landing page, so a signed-in user sent there has to find
              their way back in. /requests is the screen both roles land on, and
              it redirects to the login page when the session has expired, which
              is the other reason a page here may have failed. */}
          <Link
            href="/requests"
            className="inline-flex items-center justify-center rounded-xl bg-slate-100 px-5 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-200"
          >
            Return Home
          </Link>
        </div>

        {error.digest ? (
          <p className="mt-6 text-xs text-slate-400">
            Reference code: <span className="font-mono">{error.digest}</span>
          </p>
        ) : null}
      </div>
    </div>
  );
}
