/**
 * F-10 - AC-104. The loading placeholder every list uses while its data is on
 * the way.
 *
 * Section 2.1 item 4 of the contract asks for skeleton bars rather than a
 * spinner, because a skeleton keeps the shape of what is coming and does not
 * move the page when the rows arrive.
 *
 * It carries role="status" and a label that is read out but not drawn, so a
 * screen reader announces that something is loading. A bare animated div
 * announces nothing at all, which leaves a user waiting on silence.
 */
export default function LoadingSkeleton({
  rows = 4,
  label = 'Loading',
  testId = 'loading-skeleton',
}: {
  rows?: number;
  label?: string;
  testId?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      data-testid={testId}
      className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white"
    >
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          data-testid="loading-skeleton-row"
          aria-hidden="true"
          className="flex animate-pulse items-center gap-4 px-6 py-5"
        >
          <div className="h-10 w-10 shrink-0 rounded-full bg-slate-100" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-2/5 rounded bg-slate-100" />
            <div className="h-3 w-3/5 rounded bg-slate-100" />
          </div>
          <div className="h-3 w-20 shrink-0 rounded bg-slate-100" />
        </div>
      ))}
    </div>
  );
}
