-- 1. Functions: only what the app calls may be called from outside.
-- 2. Indexes behind foreign keys whose parent rows get deleted.
-- 3. Row rules that ask who is signed in once per query, not once per row.
-- 4. Deleting a whole business.

-- ------------------------------------------------------------
-- 1. Functions
-- ------------------------------------------------------------
-- A trigger runs without EXECUTE for the person whose write fired it.
DO $$
DECLARE
  f REGPROCEDURE;
BEGIN
  FOR f IN
    SELECT p.oid::regprocedure FROM pg_proc p
    WHERE p.pronamespace = 'public'::regnamespace
      AND p.prorettype = 'trigger'::regtype
      AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = p.oid AND d.deptype = 'e')
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f);
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public._bcast_cols_for_status(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._bcast_cols_for_status(TEXT) TO service_role;

-- Called by people who are signed in. The grants are spelled out because
-- hosted projects also give EXECUTE to anon by name.
DO $$
DECLARE
  f TEXT;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'set_member_role(UUID, account_role_enum)',
    'remove_account_member(UUID)',
    'transfer_account_ownership(UUID)',
    'redeem_invitation(TEXT)',
    'leave_account()',
    'touch_presence(TEXT)',
    'storage_media_proxy_url(TEXT)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated, service_role', f);
  END LOOP;
END;
$$;
-- peek_invitation and is_account_member stay open to visitors: the first
-- shows an invitation before sign-in, the second is part of the row rules
-- and answers false to them.

ALTER FUNCTION public._bcast_cols_for_status(TEXT) SET search_path = public;
ALTER FUNCTION public.update_updated_at_column() SET search_path = public;
ALTER FUNCTION public.update_ai_configs_updated_at() SET search_path = public;
ALTER FUNCTION public.update_ai_knowledge_documents_updated_at() SET search_path = public;

-- ------------------------------------------------------------
-- 2. Indexes
-- ------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_contact_notes_contact ON contact_notes (contact_id);
CREATE INDEX IF NOT EXISTS idx_contact_custom_values_field ON contact_custom_values (custom_field_id);
CREATE INDEX IF NOT EXISTS idx_deals_contact ON deals (contact_id);
CREATE INDEX IF NOT EXISTS idx_deals_conversation ON deals (conversation_id);
CREATE INDEX IF NOT EXISTS idx_broadcast_recipients_contact ON broadcast_recipients (contact_id);
CREATE INDEX IF NOT EXISTS idx_automation_logs_contact ON automation_logs (contact_id);
CREATE INDEX IF NOT EXISTS idx_automation_pending_contact ON automation_pending_executions (contact_id);
CREATE INDEX IF NOT EXISTS idx_automation_pending_log ON automation_pending_executions (log_id);
CREATE INDEX IF NOT EXISTS idx_automation_pending_step ON automation_pending_executions (parent_step_id);
CREATE INDEX IF NOT EXISTS idx_flow_runs_contact ON flow_runs (contact_id);
CREATE INDEX IF NOT EXISTS idx_flow_runs_conversation ON flow_runs (conversation_id);
CREATE INDEX IF NOT EXISTS idx_flow_runs_last_prompt ON flow_runs (last_prompt_message_id);
CREATE INDEX IF NOT EXISTS idx_notifications_account ON notifications (account_id);
CREATE INDEX IF NOT EXISTS idx_notifications_contact ON notifications (contact_id);
CREATE INDEX IF NOT EXISTS idx_notifications_conversation ON notifications (conversation_id);
CREATE INDEX IF NOT EXISTS idx_ai_usage_log_conversation ON ai_usage_log (conversation_id);

-- ------------------------------------------------------------
-- 3. Row rules
-- ------------------------------------------------------------
ALTER POLICY profiles_select ON profiles
  USING ((SELECT auth.uid()) = user_id OR is_account_member(account_id));
ALTER POLICY profiles_update ON profiles
  USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
ALTER POLICY notifications_select ON notifications
  USING ((SELECT auth.uid()) = user_id);
ALTER POLICY notifications_update ON notifications
  USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
ALTER POLICY messages_insert_own_agent ON messages
  WITH CHECK (
    sender_type = 'agent'
    AND sender_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM conversations c
      WHERE c.id = messages.conversation_id AND is_account_member(c.account_id, 'agent')
    )
  );

-- ------------------------------------------------------------
-- 4. Deleting a business
-- ------------------------------------------------------------
-- Everything of the business and the logins of its team. Payments stay
-- without a business, for the books. Files, Stripe and Meta are the
-- server's part, before this.
CREATE OR REPLACE FUNCTION public.delete_account(p_account_id UUID, p_owner UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET statement_timeout = '55s'
AS $$
DECLARE
  v_people UUID[];
  v_table REGCLASS;
BEGIN
  PERFORM 1 FROM accounts WHERE id = p_account_id AND owner_user_id = p_owner FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Only the owner can delete the account' USING ERRCODE = '42501';
  END IF;
  SELECT array_agg(user_id) INTO v_people FROM profiles WHERE account_id = p_account_id;

  -- Somebody here may once have worked for another business. What they made
  -- there is deleted with their login unless it goes to that owner.
  FOR v_table IN
    SELECT c.conrelid::regclass
    FROM pg_constraint c
    JOIN pg_attribute u ON u.attrelid = c.conrelid AND u.attnum = c.conkey[1]
    JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attname = 'account_id' AND NOT a.attisdropped
    WHERE c.contype = 'f' AND c.confdeltype = 'c'
      AND c.confrelid = 'auth.users'::regclass
      AND c.connamespace = 'public'::regnamespace
      AND u.attname = 'user_id'
      AND c.conrelid NOT IN (
        'profiles'::regclass, 'member_presence'::regclass, 'notifications'::regclass
      )
  LOOP
    EXECUTE format(
      'UPDATE %s t SET user_id = a.owner_user_id FROM accounts a
       WHERE a.id = t.account_id AND t.user_id = ANY ($1) AND t.account_id <> $2',
      v_table
    ) USING v_people, p_account_id;
  END LOOP;

  DELETE FROM accounts WHERE id = p_account_id;
  DELETE FROM auth.users u
  WHERE u.id = ANY (v_people)
    AND NOT EXISTS (SELECT 1 FROM accounts a WHERE a.owner_user_id = u.id);
END;
$$;
ALTER FUNCTION public.delete_account(UUID, UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.delete_account(UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_account(UUID, UUID) TO service_role;
