import { describe, expect, it } from 'vitest';
import { feesFor } from './plans';

describe('feesFor', () => {
  it.each([
    ['marketing', 5_000, 100_000_000],
    ['marketing', 6_000, 115_000_000],
    ['utility', 6_000, 48_000_000],
  ] as const)('%s × %i', (kind, count, micros) => {
    expect(feesFor(kind, count)).toBe(micros);
  });
});
