import { describe, expect, it } from 'vitest';
import { billingNotice } from '@/components/billing/billing-banner';
import { planLimitText } from './limit-text';
import { metaPrice } from './meta-prices';
import { overLimit, templateKind, usd, type Billing } from './plans';

describe('metaPrice', () => {
  it.each([
    ['+972 50-123-4567', 0.0353],
    ['+1 415 555 0100', 0.025],
    ['+1 809 555 0100', 0.074], // Dominican Republic, not North America
    ['+7 701 555 0100', 0.0604], // Kazakhstan
    ['+7 901 555 0100', 0.0802], // Russia
    ['+995 555 000 000', 0.086],
    ['+357 99 000000', 0.0604], // Cyprus is not on the list
  ])('%s', (phone, price) => expect(metaPrice(phone, 'marketing')).toBe(price));

  it('has one price for everything that is not marketing', () => {
    expect(metaPrice('972501234567', 'reply')).toBe(metaPrice('972501234567', 'utility'));
  });
});

describe('plans', () => {
  const usage = { members: 3, invitations: 0, contacts: 900, automations: 3, flows: 1 };
  it('says what does not fit', () => {
    expect(overLimit(usage, 'starter')).toEqual(['members', 'flows']);
    expect(overLimit(usage, 'pro')).toEqual([]);
  });
  it('treats an unknown template as marketing', () => {
    expect([templateKind('UTILITY'), templateKind('Authentication'), templateKind(null)]).toEqual([
      'utility',
      'authentication',
      'marketing',
    ]);
  });
  it('writes small fees in full', () => {
    expect([usd(8_000), usd(1_234_567), usd(0), usd(-5_000_000)]).toEqual(['$0.008', '$1.23', '$0.00', '-$5.00']);
  });
  it('explains a refused write, and nothing else', () => {
    expect(planLimitText({ message: 'plan_limit:contacts' })).toMatch(/contacts/);
    expect(planLimitText({ message: 'duplicate key' })).toBeNull();
    expect(planLimitText(null)).toBeNull();
  });
});

describe('billingNotice', () => {
  const now = Date.parse('2027-01-02T00:00:00Z');
  const billing = (values: Partial<Billing>) =>
    ({ state: 'active', paying: true, trialEndsAt: '2027-01-04T00:00:00Z', availableMicros: 5e6, ...values }) as Billing;
  it.each([
    [{}, null],
    [{ state: 'trial', paying: false }, { id: 'trial', tone: 'warn', days: 2 }],
    [{ state: 'trial', paying: true }, null],
    [{ state: 'locked' }, { id: 'ended', tone: 'bad' }],
    [{ availableMicros: 0 }, { id: 'noBalance', tone: 'bad' }],
    [{ availableMicros: 1000 }, { id: 'lowBalance', tone: 'warn' }],
    [{ availableMicros: 1000, autoRefill: true }, null],
  ] as [Partial<Billing>, unknown][])('%o', (values, notice) =>
    expect(billingNotice(billing(values), now)).toEqual(notice),
  );
});
