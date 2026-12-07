import { describe, it, expect } from 'vitest';
import { money, num, formatDate, stockStatus, initials, cx, newKey, toInputDate } from './format';

describe('format utils', () => {
  it('formats money with the BDT symbol and two decimals', () => {
    expect(money(1234.5)).toBe('৳1,234.50');
    expect(money(0)).toBe('৳0.00');
    expect(money(undefined)).toBe('৳0.00');
  });
  it('formats numbers with thousands separators', () => {
    expect(num(1234567)).toBe('1,234,567');
    expect(num(null)).toBe('0');
  });
  it('formats dates in Asia/Dhaka (UTC+6), crossing midnight correctly', () => {
    // 20:00 UTC on the 1st is already 02:00 on the 2nd in Dhaka
    expect(formatDate('2026-03-01T20:00:00Z', 'DD-MM-YYYY', 'Asia/Dhaka')).toBe('02-03-2026');
    expect(formatDate('2026-03-01T20:00:00Z', 'YYYY-MM-DD', 'UTC')).toBe('2026-03-01');
  });
  it('derives stock status from quantity and minimum level', () => {
    expect(stockStatus({ stockQuantity: 0, minStockLevel: 10 })).toBe('out');
    expect(stockStatus({ stockQuantity: 10, minStockLevel: 10 })).toBe('low');
    expect(stockStatus({ stockQuantity: 11, minStockLevel: 10 })).toBe('in');
  });
  it('builds initials, class names, keys and input dates', () => {
    expect(initials('PharmaNova Admin User')).toBe('PA');
    expect(initials('')).toBe('?');
    expect(cx('a', false, 'b', null)).toBe('a b');
    expect(newKey()).not.toBe(newKey());
    expect(toInputDate('2026-05-04T10:00:00Z')).toBe('2026-05-04');
  });
});
