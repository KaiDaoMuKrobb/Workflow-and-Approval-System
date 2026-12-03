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

/**
 * Escapes one cell value according to RFC 4180:
 * wraps fields containing commas, double quotes, CR, or LF in double quotes
 * and doubles any embedded quote characters.
 */
export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) {
    return '';
  }
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Serializes expense report rows into RFC 4180 CSV with a standardized header row.
 * When `rows` is empty, returns the header row only (AC-96).
 */
export function buildExpenseReportCsv(rows: ExportExpenseRow[]): string {
  const headerLine = EXPORT_CSV_HEADERS.join(',');
  if (rows.length === 0) {
    return `${headerLine}\n`;
  }

  const bodyLines = rows.map((row) =>
    [
      row.requestNumber,
      row.title,
      row.status,
      row.requesterName,
      row.requesterDepartment,
      row.submittedAt ?? '',
      row.decidedAt ?? '',
      row.reviewerName ?? '',
      row.itemCount,
      row.totalAmount,
      row.itemsSummary,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return `${[headerLine, ...bodyLines].join('\n')}\n`;
}
