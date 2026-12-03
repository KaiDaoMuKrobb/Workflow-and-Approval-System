// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import LoadingSkeleton from '../../src/components/LoadingSkeleton';

/**
 * F-10 - AC-104, the loading placeholder.
 *
 * What matters is not that something spins but that a waiting user, including
 * one using a screen reader, is told the page is working. The bars themselves
 * are decoration and are hidden from the accessibility tree on purpose.
 */
describe('Feature F-10: Loading skeleton (AC-104)', () => {
  afterEach(cleanup);

  it('TEST-104a / AC-104: the skeleton is announced as a status with a readable label', () => {
    render(<LoadingSkeleton label="Loading your claims" />);

    expect(screen.getByRole('status')).toBeDefined();
    expect(screen.getByText('Loading your claims')).toBeDefined();
  });

  it('TEST-104b: the placeholder bars are drawn but kept out of the accessibility tree', () => {
    render(<LoadingSkeleton rows={3} />);

    const rows = screen.getAllByTestId('loading-skeleton-row');
    expect(rows).toHaveLength(3);
    for (const row of rows) {
      expect(row.getAttribute('aria-hidden')).toBe('true');
    }
  });

  it('TEST-104c: the number of bars follows the rows asked for', () => {
    render(<LoadingSkeleton rows={6} />);

    expect(screen.getAllByTestId('loading-skeleton-row')).toHaveLength(6);
  });
});
