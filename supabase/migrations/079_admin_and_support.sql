-- ============================================================
-- 079_admin_and_support
--
--   * Questions businesses send us (`support_tickets`, `support_messages`).
--   * The area where we run the product: sessions opened with a code that is
--     sent by email, a log of everything done there, and the numbers it
--     shows. It never reads the content of a business's conversations.
-- ============================================================

CREATE TABLE support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  subject TEXT NOT NULL CHECK (length(subject) BETWEEN 3 AND 150),
  status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'answered', 'closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
COMMENT ON COLUMN support_tickets.status IS 'waiting: for us. answered: for the business.';
CREATE INDEX idx_support_tickets_account ON support_tickets (account_id, updated_at DESC);
CREATE INDEX idx_support_tickets_status ON support_tickets (status, updated_at);

CREATE TABLE support_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  author_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  from_us BOOLEAN NOT NULL DEFAULT FALSE,
  body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 5000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_support_messages_ticket ON support_messages (ticket_id, created_at);

CREATE TABLE admin_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  user_agent TEXT,
  opened_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at TIMESTAMPTZ
);

CREATE TABLE admin_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  account_id UUID REFERENCES accounts(id) ON DELETE SET NULL,
  details JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_admin_log_created ON admin_log (created_at DESC);
CREATE INDEX idx_admin_log_account ON admin_log (account_id, created_at DESC);

ALTER TABLE support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON support_tickets, support_messages, admin_sessions, admin_log
  FROM PUBLIC, anon, authenticated;
GRANT ALL ON support_tickets, support_messages, admin_sessions, admin_log TO service_role;
GRANT SELECT ON support_tickets, support_messages TO authenticated;

CREATE POLICY support_tickets_select ON support_tickets FOR SELECT TO authenticated
  USING (is_account_member(account_id));
CREATE POLICY support_messages_select ON support_messages FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM support_tickets t
    WHERE t.id = ticket_id AND is_account_member(t.account_id)
  ));

-- ------------------------------------------------------------
-- Numbers for the admin area
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_overview()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH state AS (
    SELECT s.*, private.subscription_state(s) AS now_state, p.price_cents
    FROM subscriptions s JOIN plans p ON p.id = s.plan
  ), days AS (
    SELECT d::DATE AS day FROM generate_series(current_date - 29, current_date, '1 day') d
  )
  SELECT jsonb_build_object(
    'accounts', (SELECT count(*) FROM accounts),
    'newAccounts', (SELECT count(*) FROM accounts WHERE created_at > now() - INTERVAL '30 days'),
    'newAccountsBefore', (SELECT count(*) FROM accounts
      WHERE created_at > now() - INTERVAL '60 days' AND created_at <= now() - INTERVAL '30 days'),
    'states', (SELECT COALESCE(jsonb_object_agg(now_state, n), '{}')
      FROM (SELECT now_state, count(*) AS n FROM state GROUP BY 1) x),
    'paying', (SELECT COALESCE(jsonb_object_agg(plan, n), '{}')
      FROM (SELECT plan, count(*) AS n FROM state
        WHERE stripe_subscription_id IS NOT NULL AND now_state IN ('active', 'grace') GROUP BY 1) x),
    'monthlyCents', (SELECT COALESCE(sum(price_cents), 0) FROM state
      WHERE stripe_subscription_id IS NOT NULL AND now_state IN ('active', 'grace')),
    'income', (SELECT COALESCE(jsonb_object_agg(kind, cents), '{}')
      FROM (SELECT kind, sum(amount_cents - refunded_cents) AS cents FROM payments
        WHERE live AND paid_at > now() - INTERVAL '30 days' GROUP BY 1) x),
    'fees', (SELECT COALESCE(sum(fee_micros), 0) FROM message_charges
      WHERE charged_at > now() - INTERVAL '30 days'),
    'messages', (SELECT count(*) FROM message_charges
      WHERE charged_at > now() - INTERVAL '30 days'),
    'balances', (SELECT COALESCE(sum(balance_micros), 0) FROM wallets),
    'days', (SELECT jsonb_agg(jsonb_build_object(
        'day', day,
        'messages', (SELECT count(*) FROM message_charges
          WHERE charged_at >= day AND charged_at < day + 1),
        'accounts', (SELECT count(*) FROM accounts
          WHERE created_at >= day AND created_at < day + 1)
      ) ORDER BY day) FROM days),
    'health', jsonb_build_object(
      'lastJobAt', (SELECT max(d.end_time) FROM cron.job_run_details d JOIN cron.job j USING (jobid)
        WHERE j.jobname = 'sky-crm-jobs' AND d.status = 'succeeded'),
      'failedCalls', (SELECT count(*) FROM net._http_response
        WHERE created > now() - INTERVAL '1 hour'
          AND (status_code IS NULL OR status_code >= 400)),
      'waitingEvents', (SELECT count(*) FROM webhook_events
        WHERE created_at < now() - INTERVAL '5 minutes'),
      'lostEvents', (SELECT count(*) FROM webhook_events WHERE attempts >= 5),
      'sending', (SELECT count(*) FROM broadcasts WHERE status = 'sending'),
      'paused', (SELECT count(*) FROM broadcasts WHERE status = 'paused'),
      'brokenNumbers', (SELECT count(*) FROM whatsapp_config
        WHERE status <> 'connected' OR last_registration_error IS NOT NULL),
      'numbers', (SELECT count(*) FROM whatsapp_config),
      'refusedRefills', (SELECT count(*) FROM wallets WHERE refill_failed_at IS NOT NULL),
      'openTickets', (SELECT count(*) FROM support_tickets WHERE status = 'waiting')
    )
  );
$$;

CREATE OR REPLACE FUNCTION public.admin_accounts(
  p_search TEXT DEFAULT NULL,
  p_state TEXT DEFAULT NULL,
  p_limit INTEGER DEFAULT 25,
  p_offset INTEGER DEFAULT 0,
  p_id UUID DEFAULT NULL
)
RETURNS TABLE (
  id UUID, name TEXT, owner_email TEXT, created_at TIMESTAMPTZ, plan TEXT, state TEXT,
  paying BOOLEAN, balance_micros BIGINT, members BIGINT, contacts BIGINT, messages BIGINT,
  phone TEXT, phone_problem TEXT, last_message_at TIMESTAMPTZ, total BIGINT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH found AS (
    SELECT a.id, a.name, o.email AS owner_email, a.created_at, s.plan,
      private.subscription_state(s) AS state,
      s.stripe_subscription_id IS NOT NULL AS paying,
      w.balance_micros - w.held_micros AS balance_micros,
      c.display_phone AS phone, c.last_registration_error AS phone_problem
    FROM accounts a
    JOIN subscriptions s ON s.account_id = a.id
    JOIN wallets w ON w.account_id = a.id
    LEFT JOIN auth.users o ON o.id = a.owner_user_id
    LEFT JOIN whatsapp_config c ON c.account_id = a.id
    WHERE (p_id IS NULL OR a.id = p_id)
      AND (COALESCE(p_search, '') = ''
        OR position(lower(p_search) IN lower(a.name)) > 0
        OR position(lower(p_search) IN lower(o.email)) > 0
        OR position(p_search IN COALESCE(c.display_phone, '')) > 0)
      AND (p_state IS NULL OR private.subscription_state(s) = p_state)
  ), page AS (
    SELECT f.*, count(*) OVER () AS total FROM found f
    ORDER BY f.created_at DESC, f.id LIMIT p_limit OFFSET p_offset
  )
  SELECT page.id, page.name, page.owner_email, page.created_at, page.plan, page.state,
    page.paying, page.balance_micros,
    (SELECT count(*) FROM profiles x WHERE x.account_id = page.id),
    (SELECT count(*) FROM contacts x WHERE x.account_id = page.id),
    (SELECT count(*) FROM message_charges x
      WHERE x.account_id = page.id AND x.charged_at > now() - INTERVAL '30 days'),
    page.phone, page.phone_problem,
    (SELECT max(x.last_message_at) FROM conversations x WHERE x.account_id = page.id),
    page.total
  FROM page ORDER BY page.created_at DESC, page.id;
$$;

DO $$
DECLARE
  f TEXT;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'admin_overview()', 'admin_accounts(TEXT, TEXT, INTEGER, INTEGER, UUID)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO service_role', f);
  END LOOP;
END;
$$;

-- The person who asked is told inside the product when we answer.
ALTER TABLE notifications DROP CONSTRAINT notifications_type_check;
ALTER TABLE notifications ADD CONSTRAINT notifications_type_check
  CHECK (type IN ('conversation_assigned', 'support_answered'));
