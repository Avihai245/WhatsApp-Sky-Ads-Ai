import { randomInt } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { connectErrorOf, type ConnectError } from './connect-error'
import { decrypt, encrypt } from './encryption'
import {
  exchangeSignupCode,
  listWabaPhoneNumbers,
  registerPhoneNumber,
  subscribeWabaToApp,
  unsubscribeWabaFromApp,
  verifyPhoneNumber,
} from './meta-api'

export interface SignupSettings {
  appId: string
  configId: string
}

/** Meta's connection window needs both; without them a number is connected by hand. */
export function signupSettings(): SignupSettings | null {
  const appId = process.env.META_APP_ID
  const configId = process.env.META_SIGNUP_CONFIG_ID
  return appId && configId && process.env.META_APP_SECRET ? { appId, configId } : null
}

export type ConnectResult =
  | { ok: true; phone: string | null; name: string | null }
  | { ok: false; error: ConnectError | 'taken' | 'mismatch'; detail?: string; saved?: boolean }

interface ConnectInput {
  accountId: string
  userId: string
  /** From Meta's window, or a token pasted by hand. */
  code?: string
  accessToken?: string
  phoneNumberId: string
  /** Accounts the window reported. The one that holds the number is used. */
  wabaIds: string[]
  /** The number stays in the WhatsApp Business app, where it is already registered. */
  onPhoneApp: boolean
}

/** Connects a number to an account and stores it. `db` is the service role. */
export async function connectNumber(db: SupabaseClient, input: ConnectInput): Promise<ConnectResult> {
  const { accountId, phoneNumberId } = input
  let accessToken: string
  let wabaId: string | undefined
  let info: Awaited<ReturnType<typeof verifyPhoneNumber>>
  try {
    accessToken = input.code ? await exchangeSignupCode(input.code) : input.accessToken!
    // The ids came from the browser. Only an account this token can open, and
    // that holds the number, is accepted.
    for (const id of input.wabaIds) {
      const numbers = await listWabaPhoneNumbers({ wabaId: id, accessToken })
      if (numbers.some((n) => n.id === phoneNumberId)) {
        wabaId = id
        break
      }
    }
    if (!wabaId) return { ok: false, error: 'mismatch' }
    info = await verifyPhoneNumber({ phoneNumberId, accessToken })
  } catch (err) {
    return failure(err)
  }

  // Checked only after Meta confirmed the number is theirs, so nobody can use
  // this to find out which numbers are connected.
  const { data: taken, error: takenError } = await db
    .from('whatsapp_config')
    .select('account_id')
    .eq('phone_number_id', phoneNumberId)
    .neq('account_id', accountId)
    .maybeSingle()
  if (takenError) throw takenError
  if (taken) return { ok: false, error: 'taken' }

  try {
    await subscribeWabaToApp({ wabaId, accessToken })
  } catch (err) {
    return failure(err)
  }

  const { data: before } = await db
    .from('whatsapp_config')
    .select('phone_number_id, two_step_pin')
    .eq('account_id', accountId)
    .maybeSingle()
  const pin =
    before?.phone_number_id === phoneNumberId && before.two_step_pin
      ? decrypt(before.two_step_pin)
      : String(randomInt(100_000, 1_000_000))
  const registered: { error: ConnectError | null; detail?: string } = input.onPhoneApp
    ? { error: null }
    : await register(phoneNumberId, accessToken, pin)

  const now = new Date().toISOString()
  const { error } = await db.from('whatsapp_config').upsert(
    {
      account_id: accountId,
      user_id: input.userId,
      phone_number_id: phoneNumberId,
      waba_id: wabaId,
      access_token: encrypt(accessToken),
      display_phone: info.display_phone_number ?? null,
      verified_name: info.verified_name ?? null,
      on_phone_app: input.onPhoneApp,
      two_step_pin: input.onPhoneApp || registered.error ? null : encrypt(pin),
      status: registered.error ? 'disconnected' : 'connected',
      connected_at: registered.error ? null : now,
      registered_at: registered.error ? null : now,
      subscribed_apps_at: now,
      last_registration_error: registered.error,
      updated_at: now,
    },
    { onConflict: 'account_id' },
  )
  if (error) {
    if (error.code === '23505') return { ok: false, error: 'taken' }
    throw error
  }
  if (registered.error) {
    return { ok: false, error: registered.error, detail: registered.detail, saved: true }
  }
  return { ok: true, phone: info.display_phone_number ?? null, name: info.verified_name ?? null }
}

/** Registers a stored number again, with the PIN its owner set in the past. */
export async function registerWithPin(
  db: SupabaseClient,
  accountId: string,
  pin: string,
): Promise<ConnectResult | null> {
  const { data: config } = await db
    .from('whatsapp_config')
    .select('phone_number_id, access_token, display_phone, verified_name')
    .eq('account_id', accountId)
    .maybeSingle()
  if (!config) return null
  const registered = await register(config.phone_number_id, decrypt(config.access_token), pin)
  const now = new Date().toISOString()
  const { error } = await db
    .from('whatsapp_config')
    .update(
      registered.error
        ? { last_registration_error: registered.error }
        : {
            status: 'connected',
            connected_at: now,
            registered_at: now,
            last_registration_error: null,
            two_step_pin: encrypt(pin),
          },
    )
    .eq('account_id', accountId)
  if (error) throw error
  return registered.error
    ? { ok: false, error: registered.error, detail: registered.detail, saved: true }
    : { ok: true, phone: config.display_phone, name: config.verified_name }
}

export async function disconnectNumber(db: SupabaseClient, accountId: string): Promise<void> {
  const { data: config } = await db
    .from('whatsapp_config')
    .select('waba_id, access_token')
    .eq('account_id', accountId)
    .maybeSingle()
  if (!config) return
  if (config.waba_id) {
    // Best effort: the connection may already be gone on Meta's side.
    try {
      await unsubscribeWabaFromApp({
        wabaId: config.waba_id,
        accessToken: decrypt(config.access_token),
      })
    } catch (err) {
      console.warn('[whatsapp] unsubscribe failed:', err instanceof Error ? err.message : err)
    }
  }
  const { error } = await db.from('whatsapp_config').delete().eq('account_id', accountId)
  if (error) throw error
}

async function register(phoneNumberId: string, accessToken: string, pin: string) {
  try {
    await registerPhoneNumber({ phoneNumberId, accessToken, pin })
    return { error: null }
  } catch (err) {
    const { error, detail } = failure(err)
    return { error, detail }
  }
}

function failure(err: unknown): { ok: false; error: ConnectError; detail?: string } {
  const error = connectErrorOf(err)
  const detail = err instanceof Error ? err.message : String(err)
  console.error(`[whatsapp] connect failed (${error}):`, detail)
  return { ok: false, error, detail: error === 'unreachable' ? undefined : detail }
}
