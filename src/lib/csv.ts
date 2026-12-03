export interface ExportLineItem {
  category: string;
  description: string;
  amount: string;
}

export interface ExportExpenseRow {
  requestNumber: string;
  title: string;
  status: string;
  requesterName: string;
  requesterDepartment: string;
  submittedAt: string | null;
  decidedAt: string | null;
  reviewerName: string | null;
  itemCount: number;
  totalAmount: string;
  itemsSummary: string;
}

export const EXPORT_CSV_HEADERS = [
  'requestNumber',
  'title',
  'status',
  'requesterName',
  'requesterDepartment',
  'submittedAt',
  'decidedAt',
  'reviewerName',
  'itemCount',
  'totalAmount',
  'itemsBreakdown',
] as const;

/** Stub for TDD red baseline: escapes one CSV cell per RFC 4180. */
export function escapeCsvCell(_value: string | number | null | undefined): string {
  return '';
}

/** Stub for TDD red baseline: serializes export rows to RFC 4180 CSV. */
export function buildExpenseReportCsv(_rows: ExportExpenseRow[]): string {
  return '';
}
