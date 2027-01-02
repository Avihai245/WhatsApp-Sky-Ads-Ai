-- 1. What came of a click on an ad goes back to Meta, for a business that
--    asked for it.
-- 2. A lower fee for marketing messages above 5,000 a month.

-- ------------------------------------------------------------
-- 1. Conversions
-- ------------------------------------------------------------
-- The last ad each contact wrote through. `contacts.referral_source` keeps
-- the first one, for the people of the business to read.
CREATE TABLE ad_clicks (
  contact_id UUID PRIMARY KEY REFERENCES contacts(id) ON DELETE CASCADE,
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  clid TEXT NOT NULL,
  waba_id TEXT NOT NULL,
  clicked_at TIMESTAMPTZ NOT NULL
);
COMMENT ON COLUMN ad_clicks.clid IS 'Meta''s ctwa_clid: unique per click.';
COMMENT ON COLUMN ad_clicks.waba_id IS 'The WhatsApp account it came to. Meta knows the click only together with it.';
CREATE INDEX idx_ad_clicks_account ON ad_clicks (account_id);

CREATE TABLE conversion_settings (
  account_id UUID PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  waba_id TEXT,
  dataset_id TEXT,
  agreed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  agreed_at TIMESTAMPTZ
);
COMMENT ON COLUMN conversion_settings.agreed_at IS
  'When a manager confirmed what is sent and that the business may send it.';

CREATE TABLE conversion_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  deal_id UUID NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
  event TEXT NOT NULL CHECK (event IN ('lead', 'qualified', 'purchase')),
  clid TEXT NOT NULL,
  waba_id TEXT NOT NULL,
  value NUMERIC(12,2),
  currency TEXT,
  happened_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  status TEXT NOT NULL DEFAULT 'waiting'
    CHECK (status IN ('waiting', 'sending', 'sent', 'failed', 'unknown')),
  attempts INTEGER NOT NULL DEFAULT 0,
  due_at TIMESTAMPTZ NOT NULL DEFAULT now() + INTERVAL '30 minutes',
  sent_at TIMESTAMPTZ,
  error TEXT,
  UNIQUE (deal_id, event)
);
COMMENT ON COLUMN conversion_events.due_at IS
  'Half an hour later: what Meta received cannot be taken back, a deal dragged by mistake can.';
COMMENT ON COLUMN conversion_events.status IS
  'unknown: no answer came. Not sent again, because Meta does not drop doubles.';
-- A click is one lead, however many deals were opened for it.
CREATE UNIQUE INDEX idx_conversion_events_once
  ON conversion_events (account_id, clid, event) WHERE event <> 'purchase';
CREATE INDEX idx_conversion_events_due ON conversion_events (due_at) WHERE status IN ('waiting', 'sending');
CREATE INDEX idx_conversion_events_account ON conversion_events (account_id, happened_at DESC);

ALTER TABLE ad_clicks ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversion_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversion_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ad_clicks, conversion_settings, conversion_events FROM PUBLIC, anon, authenticated;
GRANT ALL ON ad_clicks, conversion_settings, conversion_events TO service_role;
GRANT SELECT ON conversion_settings, conversion_events TO authenticated;
CREATE POLICY conversion_settings_select ON conversion_settings FOR SELECT TO authenticated
  USING (is_account_member(account_id, 'admin'));
CREATE POLICY conversion_events_select ON conversion_events FOR SELECT TO authenticated
  USING (is_account_member(account_id, 'admin'));

-- How far a deal got. A won deal passed every step; a purchase needs a sum.
CREATE OR REPLACE FUNCTION private.conversions_of(d deals)
RETURNS TEXT[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT ARRAY['lead']
    || CASE WHEN d.status = 'won' OR (d.status = 'open' AND EXISTS (
         SELECT 1 FROM pipeline_stages now, pipeline_stages before
         WHERE now.id = d.stage_id AND before.pipeline_id = now.pipeline_id
           AND before.position < now.position
       )) THEN ARRAY['qualified'] ELSE '{}' END
    || CASE WHEN d.status = 'won' AND d.value > 0 THEN ARRAY['purchase'] ELSE '{}' END;
$$;

CREATE OR REPLACE FUNCTION private.note_conversions()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO conversion_events (account_id, deal_id, event, clid, waba_id)
  SELECT NEW.account_id, NEW.id, e, c.clid, c.waba_id
  FROM conversion_settings s
  JOIN ad_clicks c ON c.contact_id = NEW.contact_id AND c.account_id = NEW.account_id
  CROSS JOIN unnest(private.conversions_of(NEW)) e
  WHERE s.account_id = NEW.account_id AND s.enabled
    AND c.waba_id = s.waba_id
    AND c.clicked_at > now() - INTERVAL '90 days'
  ON CONFLICT DO NOTHING;
  RETURN NULL;
END;
$$;
CREATE TRIGGER note_conversions
  AFTER INSERT OR UPDATE OF stage_id, status, value, contact_id ON deals
  FOR EACH ROW EXECUTE FUNCTION private.note_conversions();

-- Takes events whose time has come. What is no longer true is dropped, and
-- comes back if the deal gets there again.
CREATE OR REPLACE FUNCTION public.claim_conversions(p_limit INTEGER)
RETURNS TABLE (
  id UUID, account_id UUID, event TEXT, clid TEXT, waba_id TEXT, dataset_id TEXT,
  value NUMERIC, currency TEXT, happened_at TIMESTAMPTZ, attempts INTEGER, access_token TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_column
BEGIN
  UPDATE conversion_events SET status = 'unknown'
  WHERE status = 'sending' AND due_at < now() - INTERVAL '10 minutes';
  -- Meta takes events of the last seven days.
  UPDATE conversion_events SET status = 'failed', error = COALESCE(error, 'late')
  WHERE status = 'waiting' AND due_at <= now() AND happened_at < now() - INTERVAL '6 days 22 hours';
  DELETE FROM conversion_events e
  USING deals d, conversion_settings s
  WHERE e.status = 'waiting' AND e.due_at <= now()
    AND d.id = e.deal_id AND s.account_id = e.account_id
    AND NOT (s.enabled AND s.waba_id = e.waba_id AND e.event = ANY (private.conversions_of(d)));

  RETURN QUERY
  WITH due AS (
    SELECT e.id FROM conversion_events e
    WHERE e.status = 'waiting' AND e.due_at <= now()
    ORDER BY e.due_at LIMIT p_limit
    FOR UPDATE SKIP LOCKED
  ), taken AS (
    UPDATE conversion_events e
    SET status = 'sending', due_at = now(), attempts = e.attempts + 1,
        value = CASE WHEN e.event = 'purchase' THEN d.value END,
        currency = CASE WHEN e.event = 'purchase' THEN COALESCE(d.currency, 'USD') END
    FROM due, deals d
    WHERE e.id = due.id AND d.id = e.deal_id
    RETURNING e.*
  )
  SELECT t.id, t.account_id, t.event, t.clid, t.waba_id, s.dataset_id,
    t.value, t.currency, t.happened_at, t.attempts, w.access_token
  FROM taken t
  JOIN conversion_settings s ON s.account_id = t.account_id
  LEFT JOIN whatsapp_config w ON w.account_id = t.account_id AND w.waba_id = t.waba_id;
END;
$$;
REVOKE ALL ON FUNCTION public.claim_conversions(INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_conversions(INTEGER) TO service_role;

CREATE OR REPLACE FUNCTION private.run_conversions()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.conversion_events
    WHERE status IN ('waiting', 'sending') AND due_at <= now()
  ) THEN
    PERFORM private.call_app('/api/jobs/conversions');
  END IF;
END;
$$;
SELECT cron.schedule('sky-crm-conversions', '*/5 * * * *', 'SELECT private.run_conversions()');

-- ------------------------------------------------------------
-- 2. The price of many marketing messages
-- ------------------------------------------------------------
ALTER TABLE message_fees
  ADD COLUMN volume_above INTEGER,
  ADD COLUMN volume_micros BIGINT CHECK (volume_micros >= 0);
COMMENT ON COLUMN message_fees.volume_above IS
  'Messages of a calendar month (UTC) that pay the full fee. Each one after them pays volume_micros.';
UPDATE message_fees SET volume_above = 5000, volume_micros = 15000 WHERE kind = 'marketing';

ALTER TABLE wallets
  ADD COLUMN marketing_month DATE,
  ADD COLUMN marketing_count INTEGER NOT NULL DEFAULT 0;
COMMENT ON COLUMN wallets.marketing_count IS 'Marketing messages charged in marketing_month.';

-- The full fee is held when a message is sent; the lower one is known only
-- when it arrives, and the difference stays in the balance.
CREATE OR REPLACE FUNCTION private.charge_message(c message_charges)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_month DATE := date_trunc('month', now() AT TIME ZONE 'UTC');
  v_count INTEGER;
  v_fee BIGINT := c.fee_micros;
BEGIN
  IF c.kind = 'marketing' THEN
    UPDATE wallets
    SET marketing_count = CASE WHEN marketing_month = v_month THEN marketing_count ELSE 0 END + 1,
        marketing_month = v_month
    WHERE account_id = c.account_id
    RETURNING marketing_count INTO v_count;
    SELECT LEAST(v_fee, f.volume_micros) INTO v_fee FROM message_fees f
    WHERE f.kind = c.kind AND v_count > f.volume_above;
    v_fee := COALESCE(v_fee, c.fee_micros);
  END IF;
  UPDATE message_charges SET charged_at = now(), held = FALSE, fee_micros = v_fee
  WHERE account_id = c.account_id AND wamid = c.wamid;
  UPDATE wallets
  SET balance_micros = balance_micros - v_fee,
      held_micros = held_micros - CASE WHEN c.held THEN c.fee_micros ELSE 0 END
  WHERE account_id = c.account_id;
END;
$$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA private FROM PUBLIC, anon, authenticated;
