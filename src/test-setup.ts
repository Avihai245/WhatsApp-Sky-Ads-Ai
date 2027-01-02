import { vi } from 'vitest';

// Plans and fees live in the database, which unit tests do not have. Here
// every business may do everything; tests/isolation/billing.test.ts checks
// the real rules.
vi.mock('@/lib/billing/messages', () => ({
  CannotSendError: class CannotSendError extends Error {},
  sendBlock: vi.fn(async () => null),
  assertCanSend: vi.fn(async () => {}),
  recordSent: vi.fn(async () => {}),
  recordOutcome: vi.fn(async () => {}),
  planIncludes: vi.fn(async () => true),
  hasContactRoom: vi.fn(async () => true),
}));
