import { describe, expect, it } from 'vitest';
import {
  formatNilaiLogValue,
  formatWaktuLog,
  hasNilaiChanged,
  isRecentUpdate,
  parseNilaiNumber,
} from '../nilai-log';

describe('nilai-log helpers', () => {
  it('parseNilaiNumber normalizes valid numbers to 2 decimals and empties to null', () => {
    expect(parseNilaiNumber(null)).toBeNull();
    expect(parseNilaiNumber('')).toBeNull();
    expect(parseNilaiNumber('   ')).toBeNull();
    expect(parseNilaiNumber('80.00')).toBe(80);
    expect(parseNilaiNumber('83.334')).toBe(83.33);
    expect(parseNilaiNumber(75.5)).toBe(75.5);
  });

  it('hasNilaiChanged ignores formatting differences and detects real changes', () => {
    expect(hasNilaiChanged('80.00', 80)).toBe(false);
    expect(hasNilaiChanged(null, '')).toBe(false);
    expect(hasNilaiChanged(30, 80)).toBe(true);
    expect(hasNilaiChanged(null, 80)).toBe(true);
    expect(hasNilaiChanged(80, null)).toBe(true);
  });

  it('formatNilaiLogValue formats integers cleanly and null as Kosong', () => {
    expect(formatNilaiLogValue(null)).toBe('Kosong');
    expect(formatNilaiLogValue(80)).toBe('80');
    expect(formatNilaiLogValue('80.00')).toBe('80');
    expect(formatNilaiLogValue(83.33)).toBe('83.33');
  });

  it('isRecentUpdate detects timestamps inside windowHours', () => {
    const now = Date.parse('2026-12-18T13:00:00.000Z');
    expect(isRecentUpdate('2026-12-18T12:00:00.000Z', 24, now)).toBe(true);
    expect(isRecentUpdate('2026-12-16T10:00:00.000Z', 24, now)).toBe(false);
    expect(isRecentUpdate(null, 24, now)).toBe(false);
  });

  it('formatWaktuLog formats same-day as Hari ini and other days with Indonesian month', () => {
    const now = new Date(2026, 11, 18, 13, 30);
    expect(formatWaktuLog(new Date(2026, 11, 18, 9, 5), now)).toBe('Hari ini, 09:05');
    expect(formatWaktuLog(new Date(2026, 11, 17, 14, 20), now)).toBe('17 Des, 14:20');
  });
});
