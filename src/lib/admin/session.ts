// The way into the admin area. Being signed in as one of ADMIN_EMAILS is not
// enough: a code goes to that mailbox, and opens the area in this browser
// only, for a few hours at most.

import { createHash, randomBytes } from 'node:crypto';
import { createClient as createPlainClient } from '@supabase/supabase-js';
import { cookies, headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import { isPlatformAdmin } from '@/lib/platform/admins';
import { checkRateLimit } from '@/lib/rate-limit';
import { createClient } from '@/lib/supabase/server';
import { logAdmin } from './log';

const COOKIE = 'sky_crm_admin';
const OPEN_MS = 4 * 60 * 60_000;
const IDLE_MS = 30 * 60_000;

const hash = (token: string) => createHash('sha256').update(token).digest('hex');

export interface Admin {
  userId: string;
  email: string;
  sessionId: string;
}

/** The signed-in person, if they run the product. Anybody else gets a 404. */
export async function requirePlatformAdmin(): Promise<{ userId: string; email: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !isPlatformAdmin(user)) notFound();
  return { userId: user.id, email: user.email! };
}

/** Call in every admin page and action. */
export const requireAdmin = cache(async (): Promise<Admin> => {
  const person = await requirePlatformAdmin();
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) redirect('/admin/unlock');
  const db = supabaseAdmin();
  const now = Date.now();
  const { data, error } = await db
    .from('admin_sessions')
    .select('id, last_seen_at')
    .eq('token_hash', hash(token))
    .eq('user_id', person.userId)
    .is('revoked_at', null)
    .gt('opened_at', new Date(now - OPEN_MS).toISOString())
    .gt('last_seen_at', new Date(now - IDLE_MS).toISOString())
    .maybeSingle();
  if (error) throw error;
  if (!data) redirect('/admin/unlock');
  if (now - Date.parse(data.last_seen_at) > 60_000) {
    await db
      .from('admin_sessions')
      .update({ last_seen_at: new Date(now).toISOString() })
      .eq('id', data.id);
  }
  return { ...person, sessionId: data.id };
});

/** Its own client: the code proves the mailbox, and must not touch the login. */
const mailbox = () =>
  createPlainClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

/** Supabase limits how often a code is sent. */
export async function sendAdminCode(): Promise<boolean> {
  const { email } = await requirePlatformAdmin();
  const { error } = await mailbox().auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false },
  });
  if (error) console.error('[admin] the code was not sent:', error.message);
  await logAdmin(email, 'code_sent', null, { ok: !error });
  return !error;
}

export async function openAdmin(code: string): Promise<boolean> {
  const { userId, email } = await requirePlatformAdmin();
  const limit = await checkRateLimit(`admin-code:${userId}`, { limit: 8, windowMs: 15 * 60_000 });
  if (!limit.success) return false;
  const client = mailbox();
  const { data, error } = await client.auth.verifyOtp({ email, token: code, type: 'email' });
  if (error || data.user?.id !== userId) {
    await logAdmin(email, 'code_wrong');
    return false;
  }
  // Only the proof was needed, not another login.
  await client.auth.signOut({ scope: 'local' });
  const token = randomBytes(32).toString('base64url');
  const { error: saveError } = await supabaseAdmin()
    .from('admin_sessions')
    .insert({
      user_id: userId,
      email,
      token_hash: hash(token),
      user_agent: (await headers()).get('user-agent')?.slice(0, 300) ?? null,
    });
  if (saveError) throw saveError;
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NEXT_PUBLIC_SITE_URL?.startsWith('https://') ?? true,
    path: '/',
    maxAge: OPEN_MS / 1000,
  });
  await logAdmin(email, 'opened');
  return true;
}

export async function listAdminSessions() {
  const { data, error } = await supabaseAdmin()
    .from('admin_sessions')
    .select('id, email, user_agent, opened_at, last_seen_at')
    .is('revoked_at', null)
    .gt('opened_at', new Date(Date.now() - OPEN_MS).toISOString())
    .gt('last_seen_at', new Date(Date.now() - IDLE_MS).toISOString())
    .order('last_seen_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function closeAdminSession(id: string): Promise<void> {
  const { error } = await supabaseAdmin()
    .from('admin_sessions')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
}
