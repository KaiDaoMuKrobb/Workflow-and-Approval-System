import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/** Stub for TDD red baseline before F-09 implementation. */
export async function GET(_req: NextRequest) {
  return NextResponse.json(
    {
      success: false,
      error: {
        message: 'Not implemented',
        code: 'INTERNAL_ERROR',
      },
    },
    { status: 501 }
  );
}
