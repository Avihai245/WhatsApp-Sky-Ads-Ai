import { describe, expect, it } from 'vitest';
import { pickLocale } from './locales';

describe('pickLocale', () => {
  it.each([
    ['he', 'en-US', 'he'],
    ['en', 'he-IL', 'en'],
    [undefined, 'he-IL,he;q=0.9,en-US;q=0.8', 'he'],
    [undefined, 'iw-IL,en;q=0.5', 'he'],
    [undefined, 'fr,en;q=0.5,he;q=0.9', 'he'],
    [undefined, 'he;q=0,en', 'en'],
    [undefined, 'fr-FR', 'en'],
    [undefined, null, 'en'],
    ['xx', null, 'en'],
  ])('saved %s, browser %s -> %s', (saved, header, expected) => {
    expect(pickLocale(saved, header)).toBe(expected);
  });
});
