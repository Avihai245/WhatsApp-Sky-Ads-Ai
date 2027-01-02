import { describe, expect, it } from 'vitest';
import { backToLogin, googleUrl, readGoogleAnswer } from './google';

const NOW = 1_800_000_000_000;
const stored = (over = {}) =>
  JSON.stringify({ state: 's1', nonce: 'n1', next: '/join/abc', at: NOW - 1000, ...over });

describe('Google sign-in', () => {
  it('asks Google for an ID token only, back to our own address', () => {
    const url = new URL(
      googleUrl({ clientId: 'c1', origin: 'https://crm.example.com', state: 's1', hashedNonce: 'h1', locale: 'he' }),
    );
    expect(url.origin).toBe('https://accounts.google.com');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      client_id: 'c1',
      redirect_uri: 'https://crm.example.com/auth/google',
      response_type: 'id_token',
      state: 's1',
      nonce: 'h1',
    });
  });

  it('takes the token when this tab asked for it', () => {
    expect(readGoogleAnswer('#state=s1&id_token=t1', stored(), NOW)).toEqual({
      kind: 'token',
      token: 't1',
      nonce: 'n1',
      next: '/join/abc',
    });
  });

  it('refuses a token this tab did not ask for', () => {
    expect(readGoogleAnswer('#state=other&id_token=t1', stored(), NOW).kind).toBe('failed');
    expect(readGoogleAnswer('#id_token=t1', null, NOW).kind).toBe('failed');
    expect(readGoogleAnswer('#id_token=t1', stored({ state: '' }), NOW).kind).toBe('failed');
    expect(readGoogleAnswer('#state=s1&id_token=t1', 'not json', NOW).kind).toBe('failed');
  });

  it('refuses an old request and an answer without a token', () => {
    expect(readGoogleAnswer('#state=s1&id_token=t1', stored({ at: NOW - 3_600_000 }), NOW).kind).toBe('failed');
    expect(readGoogleAnswer('#state=s1', stored(), NOW).kind).toBe('failed');
  });

  it('knows when the person changed their mind', () => {
    expect(readGoogleAnswer('#state=s1&error=access_denied', stored(), NOW).kind).toBe('cancelled');
  });

  it('never leaves for another site', () => {
    expect(readGoogleAnswer('#state=s1&id_token=t1', stored({ next: '//evil.example' }), NOW).next).toBe('/dashboard');
  });

  it('keeps the invitation on the way back', () => {
    expect(backToLogin('/join/a%20b', 'google')).toBe('/login?invite=a+b&error=google');
    expect(backToLogin('/dashboard')).toBe('/login');
  });
});
