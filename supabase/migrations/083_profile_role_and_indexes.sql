-- Findings of the check before launch.

CREATE OR REPLACE FUNCTION public.enforce_profile_privilege_columns()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF current_user <> 'authenticated' THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    RAISE EXCEPTION
      'profiles are created by the signup trigger; they cannot be inserted directly'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF NEW.account_role IS DISTINCT FROM OLD.account_role
     OR NEW.account_id IS DISTINCT FROM OLD.account_id
  THEN
    RAISE EXCEPTION
      'account_role and account_id cannot be changed directly; use the account member/invitation RPCs'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  -- An old column that grants nothing. Nobody may name themselves admin
  -- there either, in case a later change starts to read it.
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    RAISE EXCEPTION 'role cannot be changed' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$function$;

-- Deleting a person, a contact or a message looks up every row that points at
-- it. Without these it reads whole tables. Left out on purpose: the links to
-- `plans` and `message_fees`, whose rows are never deleted.
CREATE INDEX IF NOT EXISTS idx_account_invitations_accepted_by_user_id ON public.account_invitations (accepted_by_user_id);
CREATE INDEX IF NOT EXISTS idx_account_invitations_account_id ON public.account_invitations (account_id);
CREATE INDEX IF NOT EXISTS idx_account_invitations_created_by_user_id ON public.account_invitations (created_by_user_id);
CREATE INDEX IF NOT EXISTS idx_admin_sessions_user_id ON public.admin_sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_ai_configs_created_by ON public.ai_configs (created_by);
CREATE INDEX IF NOT EXISTS idx_ai_configs_handoff_agent_id ON public.ai_configs (handoff_agent_id);
CREATE INDEX IF NOT EXISTS idx_ai_knowledge_documents_created_by ON public.ai_knowledge_documents (created_by);
CREATE INDEX IF NOT EXISTS idx_api_keys_created_by ON public.api_keys (created_by);
CREATE INDEX IF NOT EXISTS idx_automation_pending_executions_automation_id ON public.automation_pending_executions (automation_id);
CREATE INDEX IF NOT EXISTS idx_automation_pending_executions_user_id ON public.automation_pending_executions (user_id);
CREATE INDEX IF NOT EXISTS idx_automation_steps_parent_step_id ON public.automation_steps (parent_step_id);
CREATE INDEX IF NOT EXISTS idx_broadcasts_user_id ON public.broadcasts (user_id);
CREATE INDEX IF NOT EXISTS idx_contact_notes_user_id ON public.contact_notes (user_id);
CREATE INDEX IF NOT EXISTS idx_conversion_settings_agreed_by ON public.conversion_settings (agreed_by);
CREATE INDEX IF NOT EXISTS idx_custom_fields_user_id ON public.custom_fields (user_id);
CREATE INDEX IF NOT EXISTS idx_deals_contact_id_account_id ON public.deals (contact_id, account_id);
CREATE INDEX IF NOT EXISTS idx_deals_user_id ON public.deals (user_id);
CREATE INDEX IF NOT EXISTS idx_flow_runs_user_id ON public.flow_runs (user_id);
CREATE INDEX IF NOT EXISTS idx_flows_user_id ON public.flows (user_id);
CREATE INDEX IF NOT EXISTS idx_message_templates_user_id ON public.message_templates (user_id);
CREATE INDEX IF NOT EXISTS idx_messages_reply_to_message_id ON public.messages (reply_to_message_id);
CREATE INDEX IF NOT EXISTS idx_notifications_actor_user_id ON public.notifications (actor_user_id);
CREATE INDEX IF NOT EXISTS idx_pipelines_user_id ON public.pipelines (user_id);
CREATE INDEX IF NOT EXISTS idx_quick_replies_user_id ON public.quick_replies (user_id);
CREATE INDEX IF NOT EXISTS idx_support_messages_author_id ON public.support_messages (author_id);
CREATE INDEX IF NOT EXISTS idx_support_tickets_created_by ON public.support_tickets (created_by);
CREATE INDEX IF NOT EXISTS idx_tags_user_id ON public.tags (user_id);
CREATE INDEX IF NOT EXISTS idx_webhook_endpoints_created_by ON public.webhook_endpoints (created_by);
CREATE INDEX IF NOT EXISTS idx_whatsapp_config_user_id ON public.whatsapp_config (user_id);
