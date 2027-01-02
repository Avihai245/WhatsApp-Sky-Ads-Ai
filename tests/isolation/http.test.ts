// The same two businesses, through the running app. Many server routes use
// the service-role key, which skips the database's access rules, so the
// rules alone cannot prove these routes are safe. Business A calls every
// route that takes an id with business B's ids, by session and by API key.

import { readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { createServerClient } from '@supabase/ssr';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  ANON_KEY,
  createBusiness,
  deleteBusiness,
  snapshot,
  SUPABASE_URL,
  type Business,
} from './business';

const APP_URL = process.env.ISOLATION_APP_URL ?? 'http://127.0.0.1:3100';

let a: Business;
let b: Business;
let cookie: string;
let before: Record<string, unknown>;

async function sessionCookie(business: Business): Promise<string> {
  const jar = new Map<string, string>();
  const client = createServerClient(SUPABASE_URL, ANON_KEY, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (all) => all.forEach(({ name, value }) => jar.set(name, value)),
    },
  });
  const { error } = await client.auth.signInWithPassword(business);
  if (error) throw error;
  return [...jar].map(([name, value]) => `${name}=${value}`).join('; ');
}

beforeAll(async () => {
  [a, b] = await Promise.all([createBusiness('a'), createBusiness('b')]);
  cookie = await sessionCookie(a);
  before = await snapshot(b);
});

afterAll(async () => {
  await Promise.all([a, b].filter(Boolean).map(deleteBusiness));
});

type Auth = 'session' | 'api_key';

async function call(method: string, path: string, body?: unknown, auth: Auth = 'session') {
  const res = await fetch(APP_URL + path, {
    method,
    redirect: 'manual',
    headers: {
      ...(auth === 'session'
        ? { cookie }
        : { authorization: `Bearer ${a.apiKey}` }),
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, text: await res.text() };
}

interface Case {
  /** Folder of the route under src/app/api */
  route: string;
  method: string;
  table: string;
  path: (id: string) => string;
  body?: (business: Business) => unknown;
  auth?: Auth;
  /** False where the route would call Meta or an AI provider, or end the data, for A's own row. */
  control?: boolean;
}

const id = (route: string, table: string, method: string, extra: Partial<Case> = {}): Case => ({
  route,
  method,
  table,
  path: (value) => `/api/${route.replace(/\[[^\]]+\]/, value)}`,
  auth: route.startsWith('v1/') ? 'api_key' : 'session',
  ...extra,
});

const cases: Case[] = [
  id('automations/[id]', 'automations', 'GET'),
  id('automations/[id]', 'automations', 'PATCH', { body: () => ({ name: 'taken', steps: [] }) }),
  id('automations/[id]', 'automations', 'DELETE', { control: false }),
  id('automations/[id]/duplicate', 'automations', 'POST'),
  id('flows/[id]', 'flows', 'GET'),
  id('flows/[id]', 'flows', 'PUT', { body: () => ({ name: 'taken', nodes: [] }) }),
  id('flows/[id]', 'flows', 'DELETE', { control: false }),
  id('flows/[id]/activate', 'flows', 'POST', { body: () => ({ status: 'archived' }) }),
  id('flows/[id]/runs', 'flows', 'GET'),
  id('quick-replies/[id]', 'quick_replies', 'PATCH', {
    body: () => ({ title: 'taken', kind: 'text', content_text: 'taken' }),
  }),
  id('quick-replies/[id]', 'quick_replies', 'DELETE', { control: false }),
  id('studio/[id]', 'studio_images', 'DELETE', { control: false }),
  id('contacts/[id]/tags', 'contacts', 'POST', {
    body: (owner) => ({ tag_id: owner.rows.tags.value }),
  }),
  id('contacts/[id]/tags', 'contacts', 'DELETE', {
    body: (owner) => ({ tag_id: owner.rows.tags.value }),
    control: false,
  }),
  id('ai/knowledge/[id]', 'ai_knowledge_documents', 'GET'),
  id('ai/knowledge/[id]', 'ai_knowledge_documents', 'PATCH', {
    body: () => ({ title: 'taken', content: 'taken' }),
    control: false,
  }),
  id('ai/knowledge/[id]', 'ai_knowledge_documents', 'DELETE', { control: false }),
  id('ai/autoreply/[conversationId]', 'conversations', 'POST', {
    body: () => ({ paused: true, assign_to_me: true }),
  }),
  id('whatsapp/templates/[id]', 'message_templates', 'PATCH', {
    body: () => ({
      name: 'taken',
      category: 'Utility',
      language: 'en_US',
      body_text: 'taken',
    }),
    control: false,
  }),
  id('whatsapp/templates/[id]', 'message_templates', 'DELETE', { control: false }),
  id('whatsapp/broadcast/[id]/start', 'broadcasts', 'POST', { control: false }),
  id('account/api-keys/[id]', 'api_keys', 'DELETE', { control: false }),
  id('account/invitations/[id]', 'account_invitations', 'DELETE', { control: false }),
  id('account/members/[userId]', 'profiles', 'PATCH', {
    body: () => ({ role: 'viewer' }),
    control: false,
  }),
  id('account/members/[userId]', 'profiles', 'DELETE', { control: false }),
  id('v1/contacts/[id]', 'contacts', 'GET'),
  id('v1/contacts/[id]', 'contacts', 'PATCH', { body: () => ({ name: 'taken' }) }),
  id('v1/conversations/[id]', 'conversations', 'GET'),
  id('v1/conversations/[id]/messages', 'conversations', 'GET'),
  id('v1/broadcasts/[id]', 'broadcasts', 'GET'),
  id('v1/webhooks/[id]', 'webhook_endpoints', 'GET'),
  id('v1/webhooks/[id]', 'webhook_endpoints', 'PATCH', { body: () => ({ is_active: false }) }),
  id('v1/webhooks/[id]', 'webhook_endpoints', 'DELETE', { control: false }),
  // Ids that travel in the body.
  id('whatsapp/send', 'conversations', 'POST', {
    body: (owner) => ({
      conversation_id: owner.rows.conversations.value,
      message_type: 'text',
      content_text: 'hi',
    }),
    control: false,
  }),
  id('whatsapp/send', 'contacts', 'POST', {
    body: (owner) => ({
      contact_id: owner.rows.contacts.value,
      message_type: 'text',
      content_text: 'hi',
    }),
    control: false,
  }),
  id('whatsapp/react', 'messages', 'POST', {
    body: (owner) => ({ message_id: owner.rows.messages.value, emoji: '👍' }),
    control: false,
  }),
  id('ai/draft', 'conversations', 'POST', {
    body: (owner) => ({ conversation_id: owner.rows.conversations.value }),
    control: false,
  }),
];

// Routes with an id in the path that the table above cannot express.
const COVERED_BELOW = [
  'media/[bucket]/[...path]',
  'whatsapp/media/[mediaId]', // Meta's media id, opened with the caller's own token
  'invitations/[token]/peek', // the token itself is the permission
  'invitations/[token]/redeem',
];

const apiDir = join(process.cwd(), 'src/app/api');
const routes = (readdirSync(apiDir, { recursive: true }) as string[])
  .filter((f) => f.endsWith(`${sep}route.ts`))
  .map((f) => relative('.', f).split(sep).slice(0, -1).join('/'))
  .sort();

describe('coverage', () => {
  it('covers every route that takes an id', () => {
    const withId = routes.filter((r) => r.includes('['));
    const covered = new Set([...cases.map((c) => c.route), ...COVERED_BELOW]);
    expect(withId.filter((r) => !covered.has(r))).toEqual([]);
  });
});

describe('another business’s ids', () => {
  it.each(cases.map((c) => [`${c.method} ${c.route} (${c.table})`, c] as const))(
    '%s is refused',
    async (_name, c) => {
      const res = await call(c.method, c.path(b.rows[c.table].value), c.body?.(b), c.auth);
      expect([403, 404], `${res.status}: ${res.text}`).toContain(res.status);
      expect(res.text).not.toContain(b.marker);
      expect(await snapshot(b)).toEqual(before);
    },
  );
});

describe('mixing own and foreign ids', () => {
  it('cannot put another business’s tag on its own contact', async () => {
    const res = await call('POST', `/api/contacts/${a.rows.contacts.value}/tags`, {
      tag_id: b.rows.tags.value,
    });
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(res.text).not.toContain(b.marker);
  });
});

describe('files', () => {
  it('serves its own file and refuses another business’s', async () => {
    const own = await call('GET', `/api/media/chat-media/${a.mediaPath}`);
    expect(own.status).toBeLessThan(400);
    const theirs = await call('GET', `/api/media/chat-media/${b.mediaPath}`);
    expect([403, 404]).toContain(theirs.status);
  });
});

describe('lists', () => {
  const lists = [
    'automations', 'flows', 'quick-replies', 'account', 'account/members',
    'account/api-keys', 'account/invitations', 'ai/config', 'ai/knowledge', 'ai/usage',
  ];
  it.each(lists)('GET %s shows nothing of another business', async (path) => {
    const res = await call('GET', `/api/${path}`);
    expect(res.status, res.text).toBe(200);
    expect(res.text).not.toContain(b.marker);
    expect(res.text).not.toContain(b.accountId);
  });

  it.each(['v1/me', 'v1/contacts', 'v1/conversations', 'v1/webhooks'])(
    'GET %s with an API key shows only its own business',
    async (path) => {
      const res = await call('GET', `/api/${path}`, undefined, 'api_key');
      expect(res.status, res.text).toBe(200);
      expect(res.text).toContain(a.marker);
      expect(res.text).not.toContain(b.marker);
    },
  );
});

// Last, because these change business A. They prove the refusals above come
// from ownership and not from a malformed request.
describe('its own ids', () => {
  it.each(
    cases
      .filter((c) => c.control !== false)
      .map((c) => [`${c.method} ${c.route}`, c] as const),
  )('%s works', async (_name, c) => {
    const res = await call(c.method, c.path(a.rows[c.table].value), c.body?.(a), c.auth);
    expect(res.status, res.text).toBeLessThan(300);
  });
});
