-- ============================================================
-- 076_job_queue
--
-- Work that outlives a request. The app runs on functions that are stopped
-- after 60 seconds, so nothing long may depend on one request or on an open
-- browser tab:
--
--   * Broadcasts are delivered by a worker that takes a few recipients at a
--     time from the database. Recipients are claimed one row at a time with
--     SKIP LOCKED, so any number of workers can run together and nobody is
--     messaged twice.
--   * Incoming WhatsApp events are written down before they are answered, and
--     handled again if the first attempt was cut off.
--   * pg_cron calls the app once a minute. Where to call and the shared
--     secret come from Supabase Vault (`app_url`, `jobs_secret`). Until both
--     exist, nothing is called.
-- ============================================================

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;

CREATE EXTENSION IF NOT EXISTS pg_net;
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- ------------------------------------------------------------
-- Broadcasts
-- ------------------------------------------------------------
ALTER TABLE broadcasts
  ADD COLUMN IF NOT EXISTS header_media_url TEXT,
  ADD COLUMN IF NOT EXISTS pause_reason TEXT;

ALTER TABLE broadcasts DROP CONSTRAINT IF EXISTS broadcasts_status_check;
ALTER TABLE broadcasts ADD CONSTRAINT broadcasts_status_check
  CHECK (status IN ('draft', 'scheduled', 'sending', 'paused', 'sent', 'failed'));

COMMENT ON COLUMN broadcasts.pause_reason IS
  'Why delivery stopped: connection (the WhatsApp connection was refused) or balance.';

ALTER TABLE broadcast_recipients
  ADD COLUMN IF NOT EXISTS claimed_at TIMESTAMPTZ;

COMMENT ON COLUMN broadcast_recipients.claimed_at IS
  'When a worker took this recipient. Still pending 10 minutes later means the worker died mid-send.';

CREATE INDEX IF NOT EXISTS idx_broadcast_recipients_waiting
  ON broadcast_recipients (broadcast_id, created_at, id) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_broadcasts_active
  ON broadcasts (status, scheduled_at) WHERE status IN ('scheduled', 'sending');

-- Takes the next recipients of a running broadcast. Empty when there is
-- nothing left to take.
CREATE OR REPLACE FUNCTION public.claim_broadcast_recipients(
  p_broadcast_id UUID,
  p_limit INTEGER
)
RETURNS TABLE (recipient_id UUID, phone TEXT, params JSONB)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- A worker that died may or may not have reached Meta. A second message
  -- cannot be taken back, so these are reported and never sent by themselves.
  UPDATE broadcast_recipients r
  SET status = 'failed', error_message = 'sky:interrupted'
  WHERE r.broadcast_id = p_broadcast_id
    AND r.status = 'pending'
    AND r.claimed_at < now() - INTERVAL '10 minutes';

  RETURN QUERY
  WITH running AS (
    SELECT b.id FROM broadcasts b
    WHERE b.id = p_broadcast_id AND b.status = 'sending'
  ), next AS (
    SELECT r.id
    FROM broadcast_recipients r
    WHERE r.broadcast_id = (SELECT running.id FROM running)
      AND r.status = 'pending'
      AND r.claimed_at IS NULL
    ORDER BY r.created_at, r.id
    LIMIT p_limit
    FOR UPDATE SKIP LOCKED
  ), taken AS (
    UPDATE broadcast_recipients r
    SET claimed_at = now()
    FROM next
    WHERE r.id = next.id
    RETURNING r.id, r.contact_id, r.template_params
  )
  SELECT taken.id, c.phone, COALESCE(taken.template_params, '[]'::JSONB)
  FROM taken LEFT JOIN contacts c ON c.id = taken.contact_id;
END;
$$;

-- Gives back recipients that were taken but certainly not sent.
CREATE OR REPLACE FUNCTION public.release_broadcast_recipients(p_ids UUID[])
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE broadcast_recipients SET claimed_at = NULL
  WHERE id = ANY (p_ids) AND status = 'pending';
$$;

-- Closes a running broadcast once nobody is waiting. Returns its status.
CREATE OR REPLACE FUNCTION public.finish_broadcast(p_broadcast_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_status TEXT;
BEGIN
  UPDATE broadcasts b
  SET status = CASE
        WHEN EXISTS (
          SELECT 1 FROM broadcast_recipients r
          WHERE r.broadcast_id = b.id AND r.status <> 'failed'
        ) THEN 'sent' ELSE 'failed' END,
      updated_at = now()
  WHERE b.id = p_broadcast_id
    AND b.status = 'sending'
    AND NOT EXISTS (
      SELECT 1 FROM broadcast_recipients r
      WHERE r.broadcast_id = b.id AND r.status = 'pending'
    );
  SELECT status INTO v_status FROM broadcasts WHERE id = p_broadcast_id;
  RETURN v_status;
END;
$$;

-- Starts a broadcast, or continues a stopped one. Returns how many are
-- waiting, or NULL when it is not this account's.
CREATE OR REPLACE FUNCTION public.start_broadcast(
  p_broadcast_id UUID,
  p_account_id UUID,
  p_retry_failed BOOLEAN DEFAULT FALSE
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_waiting INTEGER;
BEGIN
  PERFORM 1 FROM broadcasts
  WHERE id = p_broadcast_id AND account_id = p_account_id
  FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;

  IF p_retry_failed THEN
    UPDATE broadcast_recipients
    SET status = 'pending', claimed_at = NULL, error_message = NULL,
        whatsapp_message_id = NULL
    WHERE broadcast_id = p_broadcast_id AND status = 'failed';
  END IF;

  SELECT count(*) INTO v_waiting FROM broadcast_recipients
  WHERE broadcast_id = p_broadcast_id AND status = 'pending';

  IF v_waiting > 0 THEN
    UPDATE broadcasts
    SET status = 'sending', pause_reason = NULL, updated_at = now()
    WHERE id = p_broadcast_id;
    PERFORM private.call_app('/api/jobs/broadcast', jsonb_build_object('id', p_broadcast_id));
  END IF;
  RETURN v_waiting;
END;
$$;

-- The send loop in the browser and its locks are gone.
DROP FUNCTION IF EXISTS public.acquire_broadcast_delivery_lease(UUID);
DROP FUNCTION IF EXISTS public.renew_broadcast_delivery_lease(UUID, TIMESTAMPTZ);
DROP FUNCTION IF EXISTS public.broadcast_delivery_in_flight(UUID);
ALTER TABLE broadcasts
  DROP COLUMN IF EXISTS delivery_lease_until,
  DROP COLUMN IF EXISTS delivery_locked_at;

-- ------------------------------------------------------------
-- Incoming WhatsApp events
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  raw_body TEXT NOT NULL,
  signature TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 1,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
COMMENT ON TABLE webhook_events IS
  'Events from Meta that were accepted and not handled yet. A row is deleted once it is handled.';
CREATE INDEX IF NOT EXISTS idx_webhook_events_attempted ON webhook_events (attempted_at);
ALTER TABLE webhook_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON webhook_events FROM PUBLIC, anon, authenticated;
GRANT ALL ON webhook_events TO service_role;

CREATE OR REPLACE FUNCTION public.claim_webhook_events(p_limit INTEGER)
RETURNS SETOF webhook_events
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE webhook_events e
  SET attempts = e.attempts + 1, attempted_at = now()
  FROM (
    SELECT id FROM webhook_events
    WHERE attempted_at < now() - INTERVAL '2 minutes' AND attempts < 5
    ORDER BY created_at
    LIMIT p_limit
    FOR UPDATE SKIP LOCKED
  ) due
  WHERE e.id = due.id
  RETURNING e.*;
$$;

-- ------------------------------------------------------------
-- Rate limits shared by every running copy of the app
-- ------------------------------------------------------------
CREATE UNLOGGED TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,
  hits INTEGER NOT NULL,
  reset_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_rate_limits_reset ON rate_limits (reset_at);
ALTER TABLE rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON rate_limits FROM PUBLIC, anon, authenticated;
GRANT ALL ON rate_limits TO service_role;

CREATE OR REPLACE FUNCTION public.hit_rate_limit(p_key TEXT, p_window_ms INTEGER)
RETURNS TABLE (hits INTEGER, reset_at TIMESTAMPTZ)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  INSERT INTO rate_limits AS r (key, hits, reset_at)
  VALUES (p_key, 1, now() + p_window_ms * INTERVAL '1 millisecond')
  ON CONFLICT (key) DO UPDATE SET
    hits = CASE WHEN r.reset_at <= now() THEN 1 ELSE r.hits + 1 END,
    reset_at = CASE WHEN r.reset_at <= now() THEN EXCLUDED.reset_at ELSE r.reset_at END
  RETURNING r.hits, r.reset_at;
$$;

-- ------------------------------------------------------------
-- Calling the app
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.call_app(p_path TEXT, p_body JSONB DEFAULT '{}')
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_url TEXT;
  v_secret TEXT;
BEGIN
  SELECT decrypted_secret INTO v_url FROM vault.decrypted_secrets WHERE name = 'app_url';
  SELECT decrypted_secret INTO v_secret FROM vault.decrypted_secrets WHERE name = 'jobs_secret';
  IF v_url IS NULL OR v_secret IS NULL THEN RETURN; END IF;
  PERFORM net.http_post(
    url := rtrim(v_url, '/') || p_path,
    body := p_body,
    headers := jsonb_build_object(
      'content-type', 'application/json',
      'authorization', 'Bearer ' || v_secret
    ),
    timeout_milliseconds := 58000
  );
END;
$$;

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
END;
$$;

CREATE OR REPLACE FUNCTION private.clean_up()
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  DELETE FROM public.rate_limits WHERE reset_at < now() - INTERVAL '1 hour';
  DELETE FROM public.webhook_events WHERE created_at < now() - INTERVAL '7 days';
  DELETE FROM cron.job_run_details WHERE end_time < now() - INTERVAL '3 days';
$$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA private FROM PUBLIC, anon, authenticated;

DO $$
DECLARE
  f TEXT;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'claim_broadcast_recipients(UUID, INTEGER)',
    'release_broadcast_recipients(UUID[])',
    'finish_broadcast(UUID)',
    'start_broadcast(UUID, UUID, BOOLEAN)',
    'claim_webhook_events(INTEGER)',
    'hit_rate_limit(TEXT, INTEGER)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO service_role', f);
  END LOOP;
END;
$$;

SELECT cron.schedule('sky-crm-jobs', '* * * * *', 'SELECT private.run_jobs()');
SELECT cron.schedule('sky-crm-clean-up', '17 3 * * *', 'SELECT private.clean_up()');
