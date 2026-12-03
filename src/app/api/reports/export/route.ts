import { NextRequest, NextResponse } from 'next/server';
import { Prisma, RequestStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getSessionUserFromRequest } from '@/lib/auth';
import { jsonError } from '@/lib/api-response';
import { buildExpenseReportCsv, ExportExpenseRow, ExportLineItem } from '@/lib/csv';

export const dynamic = 'force-dynamic';

const TERMINAL_DECISION_ACTIONS = new Set(['APPROVE', 'APPROVE_STAGE_2', 'REJECT']);
const SUBMISSION_ACTIONS = new Set(['SUBMIT', 'RESUBMIT']);

function parseDateBound(raw: string, endOfDay: boolean): Date | null {
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [y, m, d] = trimmed.split('-').map(Number);
    const candidate = new Date(
      Date.UTC(y, m - 1, d, endOfDay ? 23 : 0, endOfDay ? 59 : 0, endOfDay ? 59 : 0, endOfDay ? 999 : 0)
    );
    if (
      candidate.getUTCFullYear() !== y ||
      candidate.getUTCMonth() !== m - 1 ||
      candidate.getUTCDate() !== d
    ) {
      return null;
    }
    return candidate;
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Financial Reimbursement Report Export (F-09 / FR-10 / BR-10).
 * Enforces DEC-06 guard order: 401 -> 403 (REVIEWER only) -> 400 -> 200.
 */
export async function GET(req: NextRequest) {
  try {
    // 1. Authentication Guard (AC-90 / NFR-02)
    const sessionUser = getSessionUserFromRequest(req);
    if (!sessionUser) {
      return jsonError('Authentication required', 'UNAUTHENTICATED', 401);
    }

    // 2. Role-Based Authorization Guard (AC-91 / BR-10)
    if (sessionUser.role !== 'REVIEWER') {
      return jsonError(
        'Forbidden: Financial exports are restricted to reviewer accounts',
        'FORBIDDEN',
        403
      );
    }

    // 3. Query Parameter Validation (DEC-06: 400 VALIDATION_ERROR)
    const searchParams = req.nextUrl.searchParams;
    const rawFormat = searchParams.get('format');
    const format = (rawFormat ?? 'csv').trim().toLowerCase();
    if (format !== 'csv' && format !== 'json') {
      return jsonError(
        'Invalid query parameters: format must be "csv" or "json"',
        'VALIDATION_ERROR',
        400
      );
    }

    const fromParam = searchParams.get('from');
    const toParam = searchParams.get('to');
    const departmentParam = searchParams.get('department')?.trim();
    const statusParam = searchParams.get('status')?.trim();

    let fromDate: Date | undefined;
    let toDate: Date | undefined;

    if (fromParam) {
      const parsedFrom = parseDateBound(fromParam, false);
      if (!parsedFrom) {
        return jsonError(
          'Invalid query parameters: malformed "from" date',
          'VALIDATION_ERROR',
          400
        );
      }
      fromDate = parsedFrom;
    }

    if (toParam) {
      const parsedTo = parseDateBound(toParam, true);
      if (!parsedTo) {
        return jsonError(
          'Invalid query parameters: malformed "to" date',
          'VALIDATION_ERROR',
          400
        );
      }
      toDate = parsedTo;
    }

    if (fromDate && toDate && fromDate > toDate) {
      return jsonError(
        'Invalid query parameters: "from" date must be earlier than or equal to "to" date',
        'VALIDATION_ERROR',
        400
      );
    }

    const EXPORTABLE_STATUSES: readonly string[] = Object.values(RequestStatus).filter(
      (s) => s !== RequestStatus.DRAFT
    );
    let targetStatus: RequestStatus = RequestStatus.APPROVED;
    if (statusParam) {
      if (
        statusParam === RequestStatus.DRAFT ||
        !EXPORTABLE_STATUSES.includes(statusParam)
      ) {
        return jsonError(
          'Invalid query parameters: status must be an exportable non-DRAFT RequestStatus',
          'VALIDATION_ERROR',
          400
        );
      }
      targetStatus = statusParam as RequestStatus;
    }

    // 4. Query Scoped Expense Requests
    const where: Prisma.ExpenseRequestWhereInput = {
      status: targetStatus,
    };

    if (fromDate || toDate) {
      where.createdAt = {
        ...(fromDate ? { gte: fromDate } : {}),
        ...(toDate ? { lte: toDate } : {}),
      };
    }

    if (departmentParam) {
      where.requester = {
        department: departmentParam,
      };
    }

    const claims = await prisma.expenseRequest.findMany({
      where,
      include: {
        requester: {
          select: { name: true, department: true },
        },
        assignedReviewer: {
          select: { name: true },
        },
        secondReviewer: {
          select: { name: true },
        },
        items: {
          select: { category: true, description: true, amount: true },
          orderBy: { createdAt: 'asc' },
        },
        history: {
          select: { action: true, createdAt: true },
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const records = claims.map((claim) => {
      const submittedEvent = [...claim.history]
        .reverse()
        .find((h) => SUBMISSION_ACTIONS.has(h.action));
      const decidedEvent = claim.history.find((h) =>
        TERMINAL_DECISION_ACTIONS.has(h.action)
      );

      const items: ExportLineItem[] = claim.items.map((item) => ({
        category: item.category,
        description: item.description,
        amount: new Prisma.Decimal(item.amount).toFixed(2),
      }));

      const totalAmount = new Prisma.Decimal(claim.totalAmount).toFixed(2);
      const reviewerName =
        claim.secondReviewer?.name ?? claim.assignedReviewer?.name ?? null;

      return {
        requestNumber: claim.requestNumber,
        title: claim.title,
        status: claim.status,
        requesterName: claim.requester.name,
        requesterDepartment: claim.requester.department,
        submittedAt: submittedEvent
          ? submittedEvent.createdAt.toISOString()
          : claim.createdAt.toISOString(),
        decidedAt: decidedEvent ? decidedEvent.createdAt.toISOString() : null,
        reviewerName,
        itemCount: items.length,
        totalAmount,
        items,
      };
    });

    const dateStamp = new Date().toISOString().slice(0, 10);

    // 5. Serialize and Return Attachment Response
    if (format === 'json') {
      return NextResponse.json(records, {
        status: 200,
        headers: {
          'Content-Disposition': `attachment; filename="expense-report-${dateStamp}.json"`,
        },
      });
    }

    const csvRows: ExportExpenseRow[] = records.map((rec) => ({
      requestNumber: rec.requestNumber,
      title: rec.title,
      status: rec.status,
      requesterName: rec.requesterName,
      requesterDepartment: rec.requesterDepartment,
      submittedAt: rec.submittedAt,
      decidedAt: rec.decidedAt,
      reviewerName: rec.reviewerName,
      itemCount: rec.itemCount,
      totalAmount: rec.totalAmount,
      itemsSummary: rec.items
        .map((i) => `${i.category}: ${i.description} (${i.amount})`)
        .join('; '),
    }));

    const csvBody = buildExpenseReportCsv(csvRows);
    return new NextResponse(csvBody, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="expense-report-${dateStamp}.csv"`,
      },
    });
  } catch (error) {
    console.error('Error exporting financial report:', error);
    return jsonError('Internal server error', 'INTERNAL_ERROR', 500);
  }
}
