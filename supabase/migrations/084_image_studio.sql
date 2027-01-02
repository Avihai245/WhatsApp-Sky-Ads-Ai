-- ============================================================
-- 084_image_studio
--
-- Pictures made with AI, paid for with credits.
--
--   * Credits are whole numbers on the business's wallet. They are bought
--     from the balance, so there is one place where money comes in.
--   * A picture takes its credits when it starts and gives them back if it
--     fails. `credit_entries` has a row for every change.
--   * Only the server writes here. Members read their own business's rows.
-- ============================================================

-- ------------------------------------------------------------
-- Prices. Also in src/lib/studio/prices.ts; a test keeps them equal.
-- ------------------------------------------------------------
CREATE TABLE credit_packs (
  credits INTEGER PRIMARY KEY CHECK (credits > 0),
  price_cents INTEGER NOT NULL CHECK (price_cents > 0)
);
INSERT INTO credit_packs VALUES (100, 900), (300, 2400), (1000, 7000);

CREATE TABLE image_prices (
  kind TEXT PRIMARY KEY,
  credits INTEGER NOT NULL CHECK (credits >= 0)
);
COMMENT ON TABLE image_prices IS
  'Credits for a picture by quality. `source` is added when it starts from another picture.';
INSERT INTO image_prices VALUES ('fast', 1), ('standard', 2), ('best', 4), ('source', 1);

-- ------------------------------------------------------------
-- Credits
-- ------------------------------------------------------------
ALTER TABLE wallets ADD COLUMN credits INTEGER NOT NULL DEFAULT 0 CHECK (credits >= 0);

CREATE TABLE credit_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('welcome', 'purchase', 'image', 'returned', 'adjustment')),
  amount INTEGER NOT NULL,
  ref TEXT NOT NULL UNIQUE,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
COMMENT ON COLUMN credit_entries.ref IS 'What changed them. Unique, so nothing counts twice.';
CREATE INDEX idx_credit_entries_account ON credit_entries (account_id, created_at DESC);

ALTER TABLE wallet_entries DROP CONSTRAINT wallet_entries_kind_check;
ALTER TABLE wallet_entries ADD CONSTRAINT wallet_entries_kind_check
  CHECK (kind IN ('welcome', 'topup', 'refund', 'adjustment', 'credits'));

-- False when this was already counted. Fails if fewer than zero would be left.
CREATE FUNCTION public.change_credits(
  p_account_id UUID, p_kind TEXT, p_amount INTEGER, p_ref TEXT, p_note TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO credit_entries (account_id, kind, amount, ref, note)
  VALUES (p_account_id, p_kind, p_amount, p_ref, p_note)
  ON CONFLICT (ref) DO NOTHING;
  IF NOT FOUND THEN RETURN FALSE; END IF;
  UPDATE wallets SET credits = credits + p_amount WHERE account_id = p_account_id;
  RETURN TRUE;
END;
$$;

-- 'ok', or why not: 'plan', 'suspended', 'balance' or 'unknown'.
-- The same p_ref buys once, however often it is sent.
CREATE FUNCTION public.buy_credits(p_account_id UUID, p_credits INTEGER, p_ref UUID)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  w wallets;
  v_micros BIGINT;
  v_state TEXT;
BEGIN
  SELECT price_cents * 10000::BIGINT INTO v_micros FROM credit_packs WHERE credits = p_credits;
  IF NOT FOUND THEN RETURN 'unknown'; END IF;
  SELECT * INTO w FROM wallets WHERE account_id = p_account_id FOR UPDATE;
  IF EXISTS (
    SELECT 1 FROM credit_entries
    WHERE ref = 'purchase:' || p_ref AND account_id = p_account_id
  ) THEN RETURN 'ok'; END IF;
  SELECT private.subscription_state(s) INTO v_state FROM subscriptions s WHERE account_id = p_account_id;
  IF v_state = 'suspended' THEN RETURN 'suspended'; END IF;
  IF v_state IS NULL OR v_state = 'locked' THEN RETURN 'plan'; END IF;
  IF w.balance_micros - w.held_micros < v_micros THEN RETURN 'balance'; END IF;
  IF NOT credit_wallet(p_account_id, 'credits', -v_micros, 'credits:' || p_ref) THEN
    RETURN 'unknown';
  END IF;
  PERFORM change_credits(p_account_id, 'purchase', p_credits, 'purchase:' || p_ref);
  RETURN 'ok';
END;
$$;

-- ------------------------------------------------------------
-- Pictures
-- ------------------------------------------------------------
CREATE TABLE studio_images (
  id UUID PRIMARY KEY,
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  prompt TEXT NOT NULL CHECK (length(prompt) BETWEEN 1 AND 2000),
  shape TEXT NOT NULL CHECK (shape IN ('square', 'tall', 'wide')),
  quality TEXT NOT NULL REFERENCES image_prices(kind),
  from_picture BOOLEAN NOT NULL DEFAULT FALSE,
  credits INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'working' CHECK (status IN ('working', 'ready', 'failed')),
  problem TEXT,
  media_url TEXT,
  cost_micros BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at TIMESTAMPTZ
);
COMMENT ON COLUMN studio_images.cost_micros IS 'What the picture cost us, by the tokens reported. Not for members.';
CREATE INDEX idx_studio_images_account ON studio_images (account_id, created_at DESC);
CREATE INDEX idx_studio_images_created_by ON studio_images (created_by);
CREATE INDEX idx_studio_images_working ON studio_images (created_at) WHERE status = 'working';

-- 'ok', or why not: 'plan', 'suspended', 'credits', 'busy' or 'repeated'.
CREATE FUNCTION public.start_image(
  p_id UUID, p_account_id UUID, p_user_id UUID, p_prompt TEXT,
  p_shape TEXT, p_quality TEXT, p_from_picture BOOLEAN
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_have INTEGER;
  v_price INTEGER;
  v_state TEXT;
BEGIN
  -- One at a time for each business, so two cannot spend the same credits.
  SELECT credits INTO v_have FROM wallets WHERE account_id = p_account_id FOR UPDATE;
  IF EXISTS (SELECT 1 FROM studio_images WHERE id = p_id) THEN RETURN 'repeated'; END IF;
  SELECT private.subscription_state(s) INTO v_state FROM subscriptions s WHERE account_id = p_account_id;
  IF v_state = 'suspended' THEN RETURN 'suspended'; END IF;
  IF v_state IS NULL OR v_state = 'locked' THEN RETURN 'plan'; END IF;
  SELECT sum(credits) INTO v_price FROM image_prices
  WHERE kind = p_quality OR (p_from_picture AND kind = 'source');
  IF v_have < v_price THEN RETURN 'credits'; END IF;
  IF (SELECT count(*) FROM studio_images
      WHERE account_id = p_account_id AND status = 'working') >= 3 THEN
    RETURN 'busy';
  END IF;
  INSERT INTO studio_images (id, account_id, created_by, prompt, shape, quality, from_picture, credits)
  VALUES (p_id, p_account_id, p_user_id, p_prompt, p_shape, p_quality, p_from_picture, v_price);
  PERFORM change_credits(p_account_id, 'image', -v_price, 'image:' || p_id);
  RETURN 'ok';
END;
$$;

-- False when the picture was given up in the meantime.
CREATE FUNCTION public.finish_image(p_id UUID, p_media_url TEXT, p_cost_micros BIGINT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE studio_images
  SET status = 'ready', media_url = p_media_url, cost_micros = p_cost_micros, finished_at = now()
  WHERE id = p_id AND status = 'working';
  RETURN FOUND;
END;
$$;

CREATE FUNCTION public.fail_image(p_id UUID, p_problem TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  i studio_images;
BEGIN
  UPDATE studio_images SET status = 'failed', problem = p_problem, finished_at = now()
  WHERE id = p_id AND status = 'working'
  RETURNING * INTO i;
  IF FOUND THEN
    PERFORM change_credits(i.account_id, 'returned', i.credits, 'returned:' || p_id);
  END IF;
END;
$$;

-- The host stops a request after a minute. One that was cut off says nothing.
CREATE FUNCTION private.release_stuck_images()
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT fail_image(id, 'slow') FROM studio_images
  WHERE status = 'working' AND created_at < now() - INTERVAL '3 minutes';
$$;
SELECT cron.schedule('sky-crm-images', '* * * * *', 'SELECT private.release_stuck_images()');

-- Numbers for the admin area, of the last 30 days.
CREATE FUNCTION public.admin_studio()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'images', (SELECT count(*) FROM studio_images
      WHERE status = 'ready' AND created_at > now() - INTERVAL '30 days'),
    'costMicros', (SELECT COALESCE(sum(cost_micros), 0) FROM studio_images
      WHERE created_at > now() - INTERVAL '30 days'),
    'soldMicros', (SELECT COALESCE(-sum(amount_micros), 0) FROM wallet_entries
      WHERE kind = 'credits' AND created_at > now() - INTERVAL '30 days'),
    'unusedCredits', (SELECT COALESCE(sum(credits), 0) FROM wallets),
    'problems', (SELECT COALESCE(jsonb_object_agg(problem, n), '{}') FROM (
      SELECT problem, count(*) AS n FROM studio_images
      WHERE status = 'failed' AND created_at > now() - INTERVAL '30 days' GROUP BY 1) x)
  );
$$;

-- ------------------------------------------------------------
-- Who reads what
-- ------------------------------------------------------------
ALTER TABLE credit_packs ENABLE ROW LEVEL SECURITY;
ALTER TABLE image_prices ENABLE ROW LEVEL SECURITY;
ALTER TABLE credit_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE studio_images ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON credit_packs, image_prices, credit_entries, studio_images
  FROM PUBLIC, anon, authenticated;
GRANT ALL ON credit_packs, image_prices, credit_entries, studio_images TO service_role;

GRANT SELECT ON credit_packs, image_prices, credit_entries TO authenticated;
GRANT SELECT (credits) ON wallets TO authenticated;
GRANT SELECT (id, account_id, created_by, prompt, shape, quality, from_picture, credits,
  status, problem, media_url, created_at, finished_at) ON studio_images TO authenticated;

CREATE POLICY credit_packs_select ON credit_packs FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY image_prices_select ON image_prices FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY credit_entries_select ON credit_entries FOR SELECT TO authenticated
  USING (is_account_member(account_id, 'admin'));
CREATE POLICY studio_images_select ON studio_images FOR SELECT TO authenticated
  USING (is_account_member(account_id));

-- ------------------------------------------------------------
-- Functions from 078 that now know credits
-- ------------------------------------------------------------
-- A few credits to try with, once per person.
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
  PERFORM change_credits(NEW.id, 'welcome', 5, 'welcome:' || NEW.owner_user_id);
  RETURN NEW;
END;
$$;
SELECT public.change_credits(id, 'welcome', 5, 'welcome:' || owner_user_id) FROM accounts;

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
    'credits', w.credits,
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

-- The same as in 078, except that a business with pictures is not empty.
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
    UNION ALL SELECT 1 FROM studio_images WHERE account_id = v_old_account_id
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

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA private FROM PUBLIC, anon, authenticated;
DO $$
DECLARE
  f TEXT;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'change_credits(UUID, TEXT, INTEGER, TEXT, TEXT)',
    'buy_credits(UUID, INTEGER, UUID)',
    'start_image(UUID, UUID, UUID, TEXT, TEXT, TEXT, BOOLEAN)',
    'finish_image(UUID, TEXT, BIGINT)',
    'fail_image(UUID, TEXT)',
    'admin_studio()'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO service_role', f);
  END LOOP;
END;
$$;
