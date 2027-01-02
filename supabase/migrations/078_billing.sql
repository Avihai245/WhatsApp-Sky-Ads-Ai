-- ============================================================
-- 078_billing
--
-- What a business may do, and what it pays.
--
--   * A plan (`plans`) gives limits. The app shows them; this file enforces
--     them, so a direct call to the data API cannot go around them. A refused
--     write raises `plan_limit:<what>`.
--   * Every message we send on a business's behalf has a fee, taken from a
--     balance paid in advance (`wallets`). The fee is fixed when the message
--     is sent, held until Meta reports, and charged once, only on delivery.
--   * Amounts are in micros: 1,000,000 is one US dollar.
--   * Only the server writes here. Members read their own business's rows.
-- ============================================================

-- ------------------------------------------------------------
-- Prices. Also in src/lib/billing/plans.ts; a test keeps them equal.
-- ------------------------------------------------------------
CREATE TABLE plans (
  id TEXT PRIMARY KEY,
  price_cents INTEGER NOT NULL,
  max_members INTEGER NOT NULL,
  max_contacts INTEGER NOT NULL,
  max_automations INTEGER,
  flows BOOLEAN NOT NULL,
  ai BOOLEAN NOT NULL,
  api BOOLEAN NOT NULL
);
COMMENT ON COLUMN plans.max_automations IS 'Active at the same time. NULL: no limit.';
INSERT INTO plans VALUES
  ('starter',   490,  2,  1000,    3, FALSE, FALSE, FALSE),
  ('pro',       990,  5, 10000, NULL, TRUE,  TRUE,  FALSE),
  ('business', 1990, 15, 50000, NULL, TRUE,  TRUE,  TRUE);

CREATE TABLE message_fees (
  kind TEXT PRIMARY KEY,
  micros BIGINT NOT NULL CHECK (micros >= 0)
);
INSERT INTO message_fees VALUES
  ('marketing', 20000), ('utility', 8000), ('authentication', 8000), ('reply', 6000);

-- ------------------------------------------------------------
-- One row per business, made together with it
-- ------------------------------------------------------------
CREATE TABLE subscriptions (
  account_id UUID PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  plan TEXT NOT NULL DEFAULT 'pro' REFERENCES plans(id),
  status TEXT NOT NULL DEFAULT 'trialing'
    CHECK (status IN ('trialing', 'active', 'past_due', 'canceled')),
  trial_ends_at TIMESTAMPTZ NOT NULL DEFAULT now() + INTERVAL '14 days',
  current_period_end TIMESTAMPTZ,
  cancel_at TIMESTAMPTZ,
  past_due_since TIMESTAMPTZ,
  suspended_at TIMESTAMPTZ,
  stripe_customer_id TEXT UNIQUE,
  stripe_subscription_id TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
COMMENT ON COLUMN subscriptions.suspended_at IS 'Stopped by us, for misuse.';

COMMENT ON COLUMN broadcasts.pause_reason IS
  'Why delivery stopped: connection (the WhatsApp connection was refused), balance or plan.';

CREATE TABLE wallets (
  account_id UUID PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  balance_micros BIGINT NOT NULL DEFAULT 0,
  held_micros BIGINT NOT NULL DEFAULT 0 CHECK (held_micros >= 0),
  auto_refill BOOLEAN NOT NULL DEFAULT FALSE,
  refill_below_micros BIGINT NOT NULL DEFAULT 2000000,
  refill_cents INTEGER NOT NULL DEFAULT 1000,
  card_label TEXT,
  stripe_payment_method_id TEXT,
  refill_started_at TIMESTAMPTZ,
  refill_failed_at TIMESTAMPTZ
);
COMMENT ON COLUMN wallets.held_micros IS 'Fees of messages that were sent and not reported yet.';

CREATE TABLE wallet_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('welcome', 'topup', 'refund', 'adjustment')),
  amount_micros BIGINT NOT NULL,
  ref TEXT NOT NULL UNIQUE,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
COMMENT ON COLUMN wallet_entries.ref IS 'Where the money came from. Unique, so nothing is credited twice.';
CREATE INDEX idx_wallet_entries_account ON wallet_entries (account_id, created_at DESC);

CREATE TABLE message_charges (
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  wamid TEXT NOT NULL,
  kind TEXT REFERENCES message_fees(kind),
  fee_micros BIGINT NOT NULL DEFAULT 0,
  held BOOLEAN NOT NULL DEFAULT FALSE,
  delivered_at TIMESTAMPTZ,
  failed_at TIMESTAMPTZ,
  charged_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, wamid)
);
COMMENT ON COLUMN message_charges.kind IS
  'NULL while Meta reported a message before we wrote down that we sent it.';
CREATE INDEX idx_message_charges_charged
  ON message_charges (account_id, charged_at) WHERE charged_at IS NOT NULL;
CREATE INDEX idx_message_charges_open ON message_charges (created_at) WHERE held OR kind IS NULL;

-- Money that came in, for the customer's history and our own books. Stays
-- when the business is deleted.
CREATE TABLE payments (
  id TEXT PRIMARY KEY,
  account_id UUID REFERENCES accounts(id) ON DELETE SET NULL,
  kind TEXT NOT NULL CHECK (kind IN ('subscription', 'topup')),
  plan TEXT,
  amount_cents INTEGER NOT NULL,
  refunded_cents INTEGER NOT NULL DEFAULT 0,
  live BOOLEAN NOT NULL,
  stripe_payment_intent_id TEXT,
  document_url TEXT,
  paid_at TIMESTAMPTZ NOT NULL
);
COMMENT ON COLUMN payments.id IS 'Stripe''s own id: an invoice or a payment intent.';
CREATE INDEX idx_payments_account ON payments (account_id, paid_at DESC);
CREATE INDEX idx_payments_intent ON payments (stripe_payment_intent_id);
CREATE INDEX idx_payments_paid ON payments (paid_at);

-- Settings of the whole product, such as the Stripe connection (encrypted).
CREATE TABLE platform_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------
-- Who reads what
-- ------------------------------------------------------------
ALTER TABLE plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE message_fees ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE wallet_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE message_charges ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform_settings ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON plans, message_fees, subscriptions, wallets, wallet_entries,
  message_charges, payments, platform_settings FROM PUBLIC, anon, authenticated;
GRANT ALL ON plans, message_fees, subscriptions, wallets, wallet_entries,
  message_charges, payments, platform_settings TO service_role;

GRANT SELECT ON plans, message_fees TO authenticated;
GRANT SELECT ON wallet_entries, message_charges, payments TO authenticated;
GRANT SELECT (account_id, plan, status, trial_ends_at, current_period_end, cancel_at,
  past_due_since, suspended_at) ON subscriptions TO authenticated;
GRANT SELECT (account_id, balance_micros, held_micros, auto_refill, refill_below_micros,
  refill_cents, card_label, refill_failed_at) ON wallets TO authenticated;

CREATE POLICY plans_select ON plans FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY message_fees_select ON message_fees FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY subscriptions_select ON subscriptions FOR SELECT TO authenticated
  USING (is_account_member(account_id));
CREATE POLICY wallets_select ON wallets FOR SELECT TO authenticated
  USING (is_account_member(account_id));
CREATE POLICY wallet_entries_select ON wallet_entries FOR SELECT TO authenticated
  USING (is_account_member(account_id, 'admin'));
CREATE POLICY message_charges_select ON message_charges FOR SELECT TO authenticated
  USING (is_account_member(account_id, 'admin'));
CREATE POLICY payments_select ON payments FOR SELECT TO authenticated
  USING (is_account_member(account_id, 'admin'));

-- ------------------------------------------------------------
-- A new business: a trial, and once per person a small balance to try with
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.credit_wallet(
  p_account_id UUID, p_kind TEXT, p_micros BIGINT, p_ref TEXT, p_note TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO wallet_entries (account_id, kind, amount_micros, ref, note)
  VALUES (p_account_id, p_kind, p_micros, p_ref, p_note)
  ON CONFLICT (ref) DO NOTHING;
  IF NOT FOUND THEN RETURN FALSE; END IF;
  UPDATE wallets
  SET balance_micros = balance_micros + p_micros,
      refill_started_at = CASE WHEN p_kind = 'topup' THEN NULL ELSE refill_started_at END,
      refill_failed_at = CASE WHEN p_kind = 'topup' THEN NULL ELSE refill_failed_at END
  WHERE account_id = p_account_id;
  RETURN TRUE;
END;
$$;

CREATE OR REPLACE FUNCTION private.open_account_billing()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO subscriptions (account_id) VALUES (NEW.id);
  INSERT INTO wallets (account_id) VALUES (NEW.id);
  PERFORM credit_wallet(NEW.id, 'welcome', 1000000, 'welcome:' || NEW.owner_user_id);
  RETURN NEW;
END;
$$;
CREATE TRIGGER open_account_billing AFTER INSERT ON accounts
  FOR EACH ROW EXECUTE FUNCTION private.open_account_billing();

INSERT INTO subscriptions (account_id) SELECT id FROM accounts;
INSERT INTO wallets (account_id) SELECT id FROM accounts;
SELECT public.credit_wallet(id, 'welcome', 1000000, 'welcome:' || owner_user_id) FROM accounts;

-- ------------------------------------------------------------
-- What a business may do now
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.subscription_state(s subscriptions)
RETURNS TEXT
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT CASE
    WHEN s.suspended_at IS NOT NULL THEN 'suspended'
    WHEN s.status = 'active' THEN 'active'
    WHEN s.status = 'trialing' AND s.trial_ends_at > now() THEN 'trial'
    WHEN s.status = 'past_due'
      AND COALESCE(s.past_due_since, now()) > now() - INTERVAL '7 days' THEN 'grace'
    ELSE 'locked'
  END;
$$;

-- 'ok', or why nothing may be sent: 'plan', 'balance' or 'suspended'.
CREATE OR REPLACE FUNCTION public.can_send(p_account_id UUID)
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((
    SELECT CASE
      WHEN private.subscription_state(s) = 'suspended' THEN 'suspended'
      WHEN private.subscription_state(s) = 'locked' THEN 'plan'
      WHEN w.balance_micros - w.held_micros <= 0 THEN 'balance'
      ELSE 'ok'
    END
    FROM subscriptions s JOIN wallets w USING (account_id)
    WHERE s.account_id = p_account_id
  ), 'plan');
$$;

-- Whether the plan includes 'flows', 'ai' or 'api', and is paid for.
CREATE OR REPLACE FUNCTION public.plan_includes(p_account_id UUID, p_feature TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((
    SELECT private.subscription_state(s) NOT IN ('locked', 'suspended')
      AND CASE p_feature
        WHEN 'flows' THEN p.flows WHEN 'ai' THEN p.ai WHEN 'api' THEN p.api ELSE FALSE
      END
    FROM subscriptions s JOIN plans p ON p.id = s.plan
    WHERE s.account_id = p_account_id
  ), FALSE);
$$;

CREATE OR REPLACE FUNCTION private.billing_summary(p_account_id UUID)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'plan', s.plan,
    'state', private.subscription_state(s),
    'paying', s.stripe_subscription_id IS NOT NULL,
    'trialEndsAt', s.trial_ends_at,
    'periodEnd', s.current_period_end,
    'cancelAt', s.cancel_at,
    'pastDueSince', s.past_due_since,
    'availableMicros', w.balance_micros - w.held_micros,
    'heldMicros', w.held_micros,
    'autoRefill', w.auto_refill,
    'refillBelowMicros', w.refill_below_micros,
    'refillCents', w.refill_cents,
    'refillFailedAt', w.refill_failed_at,
    'card', w.card_label,
    'usage', jsonb_build_object(
      'members', (SELECT count(*) FROM profiles WHERE account_id = p_account_id),
      'invitations', (SELECT count(*) FROM account_invitations
        WHERE account_id = p_account_id AND accepted_at IS NULL AND expires_at > now()),
      'contacts', (SELECT count(*) FROM contacts WHERE account_id = p_account_id),
      'automations', (SELECT count(*) FROM automations
        WHERE account_id = p_account_id AND is_active),
      'flows', (SELECT count(*) FROM flows
        WHERE account_id = p_account_id AND status = 'active')
    )
  )
  FROM subscriptions s JOIN wallets w USING (account_id)
  WHERE s.account_id = p_account_id;
$$;

-- The caller's own business.
CREATE OR REPLACE FUNCTION public.my_billing()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT private.billing_summary(account_id) FROM profiles WHERE user_id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.account_billing(p_account_id UUID)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$ SELECT private.billing_summary(p_account_id); $$;

-- Charged messages by kind since a moment, for the caller's own business.
CREATE OR REPLACE FUNCTION public.my_message_usage(p_from TIMESTAMPTZ)
RETURNS TABLE (kind TEXT, messages BIGINT, micros BIGINT)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT c.kind, count(*), sum(c.fee_micros)::BIGINT
  FROM message_charges c
  WHERE c.account_id = (SELECT p.account_id FROM profiles p WHERE p.user_id = auth.uid())
    AND c.charged_at >= p_from
  GROUP BY c.kind;
$$;

-- ------------------------------------------------------------
-- Charging for messages
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.charge_message(c message_charges)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE message_charges SET charged_at = now(), held = FALSE
  WHERE account_id = c.account_id AND wamid = c.wamid;
  UPDATE wallets
  SET balance_micros = balance_micros - c.fee_micros,
      held_micros = held_micros - CASE WHEN c.held THEN c.fee_micros ELSE 0 END
  WHERE account_id = c.account_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.record_message_sent(
  p_account_id UUID, p_wamid TEXT, p_kind TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c message_charges;
BEGIN
  INSERT INTO message_charges AS m (account_id, wamid, kind, fee_micros)
  SELECT p_account_id, p_wamid, f.kind, f.micros FROM message_fees f WHERE f.kind = p_kind
  ON CONFLICT (account_id, wamid) DO UPDATE
    SET kind = EXCLUDED.kind, fee_micros = EXCLUDED.fee_micros
    WHERE m.kind IS NULL
  RETURNING m.* INTO c;
  IF NOT FOUND THEN RETURN; END IF;

  IF c.delivered_at IS NOT NULL THEN
    PERFORM private.charge_message(c);
  ELSIF c.failed_at IS NULL THEN
    UPDATE message_charges SET held = TRUE
    WHERE account_id = p_account_id AND wamid = p_wamid;
    UPDATE wallets SET held_micros = held_micros + c.fee_micros
    WHERE account_id = p_account_id;
  END IF;
END;
$$;

-- p_outcome: 'delivered' or 'failed'. Meta repeats its reports and sends them
-- in any order, so each message is charged at most once.
CREATE OR REPLACE FUNCTION public.record_message_outcome(
  p_account_id UUID, p_wamid TEXT, p_outcome TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c message_charges;
BEGIN
  INSERT INTO message_charges AS m (account_id, wamid, delivered_at, failed_at)
  VALUES (
    p_account_id, p_wamid,
    CASE WHEN p_outcome = 'delivered' THEN now() END,
    CASE WHEN p_outcome = 'failed' THEN now() END
  )
  ON CONFLICT (account_id, wamid) DO UPDATE
    SET delivered_at = COALESCE(m.delivered_at, EXCLUDED.delivered_at),
        failed_at = COALESCE(m.failed_at, EXCLUDED.failed_at)
  RETURNING m.* INTO c;

  IF c.kind IS NULL OR c.charged_at IS NOT NULL THEN RETURN; END IF;
  IF c.delivered_at IS NOT NULL THEN
    PERFORM private.charge_message(c);
  ELSIF c.held THEN
    UPDATE message_charges SET held = FALSE
    WHERE account_id = p_account_id AND wamid = p_wamid;
    UPDATE wallets SET held_micros = held_micros - c.fee_micros
    WHERE account_id = p_account_id;
  END IF;
END;
$$;

-- A phone that is off can keep a message waiting for weeks. Its fee is not
-- held that long; it is still charged if the message arrives.
CREATE OR REPLACE FUNCTION private.release_old_holds()
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  DELETE FROM message_charges
  WHERE kind IS NULL AND created_at < now() - INTERVAL '2 days';
  WITH old AS (
    UPDATE message_charges SET held = FALSE
    WHERE held AND created_at < now() - INTERVAL '3 days'
    RETURNING account_id, fee_micros
  )
  UPDATE wallets w
  SET held_micros = w.held_micros - o.total
  FROM (SELECT account_id, sum(fee_micros) AS total FROM old GROUP BY account_id) o
  WHERE w.account_id = o.account_id;
$$;

-- ------------------------------------------------------------
-- Automatic top-ups
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.refill_due(w wallets)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT w.auto_refill
    AND w.stripe_payment_method_id IS NOT NULL
    AND w.refill_failed_at IS NULL
    AND w.balance_micros - w.held_micros < w.refill_below_micros
    AND (w.refill_started_at IS NULL OR w.refill_started_at < now() - INTERVAL '1 hour');
$$;

CREATE OR REPLACE FUNCTION public.claim_refills(p_limit INTEGER)
RETURNS TABLE (account_id UUID, cents INTEGER, customer_id TEXT, payment_method_id TEXT, started_at TIMESTAMPTZ)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE wallets w
  SET refill_started_at = now()
  FROM (
    SELECT due.account_id, s.stripe_customer_id
    FROM wallets due JOIN subscriptions s USING (account_id)
    WHERE private.refill_due(due) AND s.stripe_customer_id IS NOT NULL
      AND s.suspended_at IS NULL
    LIMIT p_limit
    FOR UPDATE OF due SKIP LOCKED
  ) d
  WHERE w.account_id = d.account_id
  RETURNING w.account_id, w.refill_cents, d.stripe_customer_id, w.stripe_payment_method_id, w.refill_started_at;
$$;

-- ------------------------------------------------------------
-- Limits
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.plan_of(p_account_id UUID)
RETURNS plans
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.* FROM subscriptions s JOIN plans p ON p.id = s.plan
  WHERE s.account_id = p_account_id;
$$;

-- Staff, counting invitations that can still be accepted.
CREATE OR REPLACE FUNCTION private.limit_members()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_taken INTEGER;
BEGIN
  IF TG_TABLE_NAME = 'profiles' AND TG_OP = 'UPDATE'
     AND NEW.account_id IS NOT DISTINCT FROM OLD.account_id THEN
    RETURN NEW;
  END IF;
  -- One at a time for each business, so two cannot take the last place.
  PERFORM 1 FROM subscriptions WHERE account_id = NEW.account_id FOR UPDATE;
  SELECT count(*) INTO v_taken FROM profiles WHERE account_id = NEW.account_id;
  IF TG_TABLE_NAME = 'account_invitations' THEN
    v_taken := v_taken + (
      SELECT count(*) FROM account_invitations
      WHERE account_id = NEW.account_id AND accepted_at IS NULL AND expires_at > now()
    );
  END IF;
  IF v_taken > (private.plan_of(NEW.account_id)).max_members THEN
    RAISE EXCEPTION 'plan_limit:members' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER limit_members AFTER INSERT OR UPDATE OF account_id ON profiles
  FOR EACH ROW EXECUTE FUNCTION private.limit_members();
CREATE TRIGGER limit_members AFTER INSERT ON account_invitations
  FOR EACH ROW EXECUTE FUNCTION private.limit_members();

-- Contacts people add. A customer who writes in is always saved.
CREATE OR REPLACE FUNCTION public.assert_contact_room(p_account_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT is_account_member(p_account_id) THEN RETURN; END IF;
  IF (SELECT count(*) FROM contacts WHERE account_id = p_account_id)
     > (private.plan_of(p_account_id)).max_contacts THEN
    RAISE EXCEPTION 'plan_limit:contacts' USING ERRCODE = 'P0001';
  END IF;
END;
$$;

-- For contacts the server adds for the API. Checked before the insert.
CREATE OR REPLACE FUNCTION public.has_contact_room(p_account_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT (SELECT count(*) FROM contacts WHERE account_id = p_account_id)
    < (private.plan_of(p_account_id)).max_contacts;
$$;

CREATE OR REPLACE FUNCTION public.limit_contacts()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_account UUID;
BEGIN
  IF current_user = 'authenticated' THEN
    FOR v_account IN SELECT DISTINCT account_id FROM added LOOP
      PERFORM assert_contact_room(v_account);
    END LOOP;
  END IF;
  RETURN NULL;
END;
$$;
CREATE TRIGGER limit_contacts AFTER INSERT ON contacts
  REFERENCING NEW TABLE AS added
  FOR EACH STATEMENT EXECUTE FUNCTION public.limit_contacts();

CREATE OR REPLACE FUNCTION private.limit_automations()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_max INTEGER;
BEGIN
  IF NOT NEW.is_active OR (TG_OP = 'UPDATE' AND OLD.is_active) THEN RETURN NEW; END IF;
  PERFORM 1 FROM subscriptions WHERE account_id = NEW.account_id FOR UPDATE;
  v_max := (private.plan_of(NEW.account_id)).max_automations;
  IF v_max IS NOT NULL AND (
    SELECT count(*) FROM automations
    WHERE account_id = NEW.account_id AND is_active AND id <> NEW.id
  ) >= v_max THEN
    RAISE EXCEPTION 'plan_limit:automations' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER limit_automations BEFORE INSERT OR UPDATE OF is_active ON automations
  FOR EACH ROW EXECUTE FUNCTION private.limit_automations();

CREATE OR REPLACE FUNCTION private.limit_flows()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'active' AND (TG_OP = 'INSERT' OR OLD.status <> 'active')
     AND NOT (private.plan_of(NEW.account_id)).flows THEN
    RAISE EXCEPTION 'plan_limit:flows' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER limit_flows BEFORE INSERT OR UPDATE OF status ON flows
  FOR EACH ROW EXECUTE FUNCTION private.limit_flows();

CREATE OR REPLACE FUNCTION private.limit_api()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT (private.plan_of(NEW.account_id)).api THEN
    RAISE EXCEPTION 'plan_limit:api' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER limit_api BEFORE INSERT ON api_keys
  FOR EACH ROW EXECUTE FUNCTION private.limit_api();
CREATE TRIGGER limit_api BEFORE INSERT ON webhook_endpoints
  FOR EACH ROW EXECUTE FUNCTION private.limit_api();

-- ------------------------------------------------------------
-- Joining another business deletes the person's own empty one. The same as in
-- 047, except that one with payments or a running plan is not empty.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.redeem_invitation(
  p_token_hash TEXT
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_inv account_invitations%ROWTYPE;
  v_old_account_id UUID;
  v_old_account_owner UUID;
  v_has_other_members BOOLEAN;
  v_has_data BOOLEAN;
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_inv
  FROM account_invitations
  WHERE token_hash = p_token_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invitation not found' USING ERRCODE = '22023';
  END IF;
  IF v_inv.accepted_at IS NOT NULL THEN
    RAISE EXCEPTION 'Invitation has already been redeemed'
      USING ERRCODE = '22023';
  END IF;
  IF v_inv.expires_at <= NOW() THEN
    RAISE EXCEPTION 'Invitation has expired' USING ERRCODE = '22023';
  END IF;

  SELECT p.account_id, a.owner_user_id
  INTO v_old_account_id, v_old_account_owner
  FROM profiles p
  JOIN accounts a ON a.id = p.account_id
  WHERE p.user_id = v_caller_id
  FOR UPDATE OF p, a;

  IF v_old_account_id IS NULL THEN
    RAISE EXCEPTION 'Caller has no profile' USING ERRCODE = '42501';
  END IF;

  IF v_old_account_id = v_inv.account_id THEN
    RAISE EXCEPTION 'You are already a member of this account'
      USING ERRCODE = '23505';
  END IF;

  IF v_old_account_owner <> v_caller_id THEN
    RAISE EXCEPTION 'You are already in a shared account; sign up with a different email to join this one'
      USING ERRCODE = '23505';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM profiles
    WHERE account_id = v_old_account_id
      AND user_id <> v_caller_id
  ) INTO v_has_other_members;

  IF v_has_other_members THEN
    RAISE EXCEPTION 'Your account has other members; remove them or transfer ownership before joining another account'
      USING ERRCODE = '23505';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM contacts WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM conversations WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM broadcasts WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM automations WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM automation_logs WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM automation_pending_executions WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM flows WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM flow_runs WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM pipelines WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM deals WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM message_templates WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM tags WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM custom_fields WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM contact_notes WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM whatsapp_config WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM api_keys WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM webhook_endpoints WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM quick_replies WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM notifications WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM ai_configs WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM ai_knowledge_documents WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM ai_knowledge_chunks WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM ai_usage_log WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM message_charges WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM payments WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM subscriptions WHERE account_id = v_old_account_id
      AND stripe_subscription_id IS NOT NULL
    LIMIT 1
  ) INTO v_has_data;

  IF v_has_data THEN
    RAISE EXCEPTION 'Your account already contains data; sign up with a different email to join this one'
      USING ERRCODE = '23505';
  END IF;

  UPDATE profiles
  SET account_id = v_inv.account_id,
      account_role = v_inv.role
  WHERE user_id = v_caller_id;

  UPDATE account_invitations
  SET accepted_at = NOW(),
      accepted_by_user_id = v_caller_id
  WHERE id = v_inv.id;

  DELETE FROM accounts WHERE id = v_old_account_id;

  RETURN v_inv.account_id;
END;
$$;

-- ------------------------------------------------------------
-- The scheduler also fills balances and releases old holds
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.run_jobs()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_id UUID;
BEGIN
  UPDATE public.broadcasts
  SET status = 'sending', updated_at = now()
  WHERE status = 'scheduled' AND scheduled_at <= now();

  -- One call each, so a large broadcast does not hold up the others.
  FOR v_id IN
    SELECT id FROM public.broadcasts WHERE status = 'sending'
    ORDER BY updated_at LIMIT 100
  LOOP
    PERFORM private.call_app('/api/jobs/broadcast', jsonb_build_object('id', v_id));
  END LOOP;

  PERFORM private.call_app('/api/jobs/automations');
  PERFORM private.call_app('/api/jobs/flows');
  IF EXISTS (
    SELECT 1 FROM public.webhook_events
    WHERE attempted_at < now() - INTERVAL '2 minutes' AND attempts < 5
  ) THEN
    PERFORM private.call_app('/api/jobs/webhooks');
  END IF;
  IF EXISTS (SELECT 1 FROM public.wallets w WHERE private.refill_due(w)) THEN
    PERFORM private.call_app('/api/jobs/billing');
  END IF;
END;
$$;

SELECT cron.schedule('sky-crm-holds', '41 * * * *', 'SELECT private.release_old_holds()');

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA private FROM PUBLIC, anon, authenticated;

DO $$
DECLARE
  f TEXT;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'credit_wallet(UUID, TEXT, BIGINT, TEXT, TEXT)',
    'can_send(UUID)',
    'plan_includes(UUID, TEXT)',
    'account_billing(UUID)',
    'record_message_sent(UUID, TEXT, TEXT)',
    'record_message_outcome(UUID, TEXT, TEXT)',
    'claim_refills(INTEGER)',
    'my_billing()',
    'my_message_usage(TIMESTAMPTZ)',
    'assert_contact_room(UUID)',
    'has_contact_room(UUID)',
    'limit_contacts()'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO service_role', f);
  END LOOP;
END;
$$;
GRANT EXECUTE ON FUNCTION public.my_billing() TO authenticated;
GRANT EXECUTE ON FUNCTION public.my_message_usage(TIMESTAMPTZ) TO authenticated;
-- Called from the trigger on contacts. It only says whether there is room.
GRANT EXECUTE ON FUNCTION public.assert_contact_room(UUID) TO authenticated;
