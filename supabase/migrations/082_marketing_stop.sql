-- People who asked for no more marketing messages.

ALTER TABLE contacts
  ADD COLUMN marketing_stopped_at TIMESTAMPTZ,
  ADD COLUMN marketing_stopped_by TEXT
    CHECK (marketing_stopped_by IN ('contact', 'whatsapp', 'team'));
COMMENT ON COLUMN contacts.marketing_stopped_by IS
  'contact: wrote a stop word. whatsapp: stopped it in WhatsApp itself. team: marked by the business.';
CREATE INDEX idx_contacts_marketing_stopped ON contacts (account_id)
  WHERE marketing_stopped_at IS NOT NULL;

-- Also says who stopped: a person can ask while the broadcast is running.
DROP FUNCTION public.claim_broadcast_recipients(UUID, INTEGER);
CREATE FUNCTION public.claim_broadcast_recipients(
  p_broadcast_id UUID,
  p_limit INTEGER
)
RETURNS TABLE (recipient_id UUID, phone TEXT, params JSONB, stopped BOOLEAN)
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
  SELECT taken.id, c.phone, COALESCE(taken.template_params, '[]'::JSONB),
         c.marketing_stopped_at IS NOT NULL
  FROM taken LEFT JOIN contacts c ON c.id = taken.contact_id;
END;
$$;
REVOKE ALL ON FUNCTION public.claim_broadcast_recipients(UUID, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_broadcast_recipients(UUID, INTEGER) TO service_role;
