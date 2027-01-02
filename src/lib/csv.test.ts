import { describe, expect, it } from 'vitest';
import { parseContactCsv } from '@/lib/contacts/parse-contact-csv';
import { toCsv } from './csv';

describe('toCsv', () => {
  it('quotes, and turns formulas into text but leaves phone numbers', () => {
    expect(toCsv([['a"b', '=HYPERLINK("x")', '+972 50-123', '+1+cmd|x', '-2', '']])).toBe(
      '\uFEFF"a""b","\'=HYPERLINK(""x"")","+972 50-123","\'+1+cmd|x","\'-2",""',
    );
  });

  it('comes back in through the import', () => {
    const { rows } = parseContactCsv(
      toCsv([
        ['phone', 'name', 'email', 'company', 'tags', 'created_at'],
        ['+972501234567', 'דנה, כהן', 'd@x.co', '', 'VIP; חדש', '2027-01-01'],
      ]),
    );
    expect(rows).toEqual([
      { phone: '+972501234567', name: 'דנה, כהן', email: 'd@x.co', company: undefined, tagNames: ['VIP', 'חדש'] },
    ]);
  });
});
