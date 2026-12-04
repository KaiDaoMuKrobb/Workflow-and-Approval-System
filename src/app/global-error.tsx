'use client';

import { useEffect } from 'react';

/**
 * F-10 - AC-103. The last resort boundary.
 *
 * app/error.tsx keeps the root layout mounted, so it cannot catch a failure in
 * the layout itself. Next.js renders this one instead, replacing the whole
 * document, which is why it carries its own html and body elements.
 *
 * It repeats the markup rather than importing the segment boundary because the
 * two render into different trees: this file owns the document, and a component
 * that assumes a body already exists cannot provide one.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Unhandled error in the root layout:', error);
  }, [error]);

  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <div className="min-h-screen flex items-center justify-center p-6">
          <div
            role="alert"
            data-testid="global-error-boundary"
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm text-center"
          >
            <h1 className="text-lg font-semibold text-slate-900">
              ExpenseFlow could not start
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              The application failed to load. Your claims and approvals are unaffected.
            </p>

            <button
              type="button"
              onClick={reset}
              className="mt-6 inline-flex items-center justify-center rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
            >
              Try Again
            </button>

            {error.digest ? (
              <p className="mt-6 text-xs text-slate-400">
                Reference code: <span className="font-mono">{error.digest}</span>
              </p>
            ) : null}
          </div>
        </div>
      </body>
    </html>
  );
}
