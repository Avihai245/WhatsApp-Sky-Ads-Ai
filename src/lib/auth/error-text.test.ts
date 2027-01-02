import { describe, expect, it } from 'vitest';
import en from '../../../messages/en.json';
import { authErrorText } from './error-text';

const texts = en.AuthErrors;

describe('authErrorText', () => {
  it.each([
    [{ code: 'invalid_credentials', status: 400 }, texts.credentials],
    [{ code: 'over_email_send_rate_limit', status: 429 }, texts.tooMany],
    [{ status: 429 }, texts.tooMany],
    [{ name: 'AuthRetryableFetchError', status: 0 }, texts.offline],
    [{ name: 'AuthRetryableFetchError', status: 502 }, texts.other],
    [{ code: 'unexpected_failure', status: 500 }, texts.other],
  ])('%o', (error, text) => {
    expect(authErrorText(error)).toBe(text);
  });
});
