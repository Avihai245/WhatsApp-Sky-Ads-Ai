-- ============================================================
-- 077_whatsapp_signup
--
-- Businesses connect their number in Meta's own window (Embedded Signup).
-- The app has one webhook for everybody, so a verify token per business is
-- gone: it lives in META_WEBHOOK_VERIFY_TOKEN.
-- ============================================================

ALTER TABLE whatsapp_config
  DROP COLUMN IF EXISTS verify_token,
  ADD COLUMN IF NOT EXISTS display_phone TEXT,
  ADD COLUMN IF NOT EXISTS verified_name TEXT,
  ADD COLUMN IF NOT EXISTS on_phone_app BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS two_step_pin TEXT;

COMMENT ON COLUMN whatsapp_config.on_phone_app IS
  'The number is also used in the WhatsApp Business app on a phone.';
COMMENT ON COLUMN whatsapp_config.two_step_pin IS
  'Encrypted. The PIN the number was registered with; Meta asks for it to register again.';
COMMENT ON COLUMN whatsapp_config.last_registration_error IS
  'Why the number does not work, as a code: see src/lib/whatsapp/connect-error.ts.';

GRANT SELECT (display_phone, verified_name, on_phone_app)
  ON TABLE public.whatsapp_config TO authenticated;
