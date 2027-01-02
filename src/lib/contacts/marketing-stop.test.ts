import { describe, expect, it } from 'vitest';
import { asksToStop } from './marketing-stop';

describe('asksToStop', () => {
  it.each(['הסר', ' הסר. ', '״הסר״', 'הסירו אותי!', 'STOP', 'Stop promotions', 'opt-out'])('%s', (text) => {
    expect(asksToStop(text)).toBe(true);
  });
  it.each(['', null, 'תפסיקו לשלוח לבית, אני בעבודה', 'אפשר להסיר את הפריט מההזמנה?', "don't stop", '👍'])(
    'not: %s',
    (text) => expect(asksToStop(text)).toBe(false),
  );
});
