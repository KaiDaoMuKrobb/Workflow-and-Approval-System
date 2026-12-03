import { describe, it, expect } from 'vitest';
import {
  escapeCsvCell,
  buildExpenseReportCsv,
  EXPORT_CSV_HEADERS,
  ExportExpenseRow,
} from '../../src/lib/csv';

describe('CSV Serialization Utility (F-09 / AC-94 / TEST-94)', () => {
  it('TEST-94a / AC-94: escapes commas, double quotes, and newlines according to RFC 4180', () => {
    expect(escapeCsvCell('Engineering')).toBe('Engineering');
    expect(escapeCsvCell('Dinner, Team "A"')).toBe('"Dinner, Team ""A"""');
    expect(escapeCsvCell('Line 1\nLine 2')).toBe('"Line 1\nLine 2"');
    expect(escapeCsvCell(null)).toBe('');
    expect(escapeCsvCell(42)).toBe('42');
  });

  it('TEST-94b / AC-94 & AC-96: builds compliant CSV with header row even when empty', () => {
    const emptyCsv = buildExpenseReportCsv([]);
    expect(emptyCsv.trim()).toBe(EXPORT_CSV_HEADERS.join(','));

    const row: ExportExpenseRow = {
      requestNumber: 'EXP-202612-0001',
      title: 'Dinner, Team "A"',
      status: 'APPROVED',
      requesterName: 'Alice Requester',
      requesterDepartment: 'Engineering',
      submittedAt: '2026-11-15T08:00:00.000Z',
      decidedAt: '2026-11-16T09:30:00.000Z',
      reviewerName: 'Carol Manager',
      itemCount: 1,
      totalAmount: '1500.00',
      itemsSummary: 'MEALS: Client "VIP" Lunch (1500.00)',
    };

    const csv = buildExpenseReportCsv([row]);
    const lines = csv.trim().split('\n');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toBe(EXPORT_CSV_HEADERS.join(','));
    expect(lines[1]).toContain('"Dinner, Team ""A"""');
    expect(lines[1]).toContain('"MEALS: Client ""VIP"" Lunch (1500.00)"');
    expect(lines[1]).toContain('1500.00');
  });
});
