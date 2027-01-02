import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';

/**
 * Lets in only our own scheduler (`private.call_app`, migration 076), which
 * sends JOBS_SECRET. Returns the refusal, or null when the call may go on.
 */
export function refuseJob(request: Request): NextResponse | null {
  const expected = process.env.JOBS_SECRET;
  if (!expected) {
    return NextResponse.json({ error: 'jobs not configured' }, { status: 503 });
  }
  const a = Buffer.from(request.headers.get('authorization') ?? '');
  const b = Buffer.from(`Bearer ${expected}`);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  return null;
}

/**
 * The host stops a call after 60 seconds. A job takes no new work after this
 * long, which leaves room to finish what it holds; the next call goes on.
 */
export const JOB_BUDGET_MS = 40_000;
