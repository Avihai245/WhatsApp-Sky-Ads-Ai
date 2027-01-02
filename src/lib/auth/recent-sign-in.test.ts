import { describe, expect, it } from 'vitest';
import { signedInRecently } from './recent-sign-in';

const NOW = 1_800_000_000_000;
const client = (claims: object | null) =>
  ({ auth: { getClaims: async () => ({ data: claims && { claims }, error: null }) } }) as never;
const ago = (minutes: number) => NOW / 1000 - minutes * 60;

describe('signedInRecently', () => {
  it('accepts a proof from the last minutes, next to older ones', async () => {
    const amr = [
      { method: 'oauth', timestamp: ago(900) },
      { method: 'otp', timestamp: ago(1) },
    ];
    expect(await signedInRecently(client({ amr }), NOW)).toBe(true);
  });

  it('refuses an old proof, a missing one, and no session', async () => {
    expect(await signedInRecently(client({ amr: [{ method: 'otp', timestamp: ago(11) }] }), NOW)).toBe(false);
    expect(await signedInRecently(client({ amr: ['otp'] }), NOW)).toBe(false);
    expect(await signedInRecently(client({}), NOW)).toBe(false);
    expect(await signedInRecently(client(null), NOW)).toBe(false);
  });
});
