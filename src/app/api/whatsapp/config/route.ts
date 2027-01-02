import { NextResponse } from 'next/server'
import { getCurrentAccount, requireRole, toErrorResponse } from '@/lib/auth/account'
import { supabaseAdmin } from '@/lib/flows/admin-client'
import { getT } from '@/lib/i18n/translate'
import { checkRateLimit, rateLimitResponse, RATE_LIMITS } from '@/lib/rate-limit'
import { connectErrorOf } from '@/lib/whatsapp/connect-error'
import {
  connectNumber,
  disconnectNumber,
  signupSettings,
  type ConnectResult,
} from '@/lib/whatsapp/connect-number'
import { decrypt } from '@/lib/whatsapp/encryption'
import { verifyPhoneNumber } from '@/lib/whatsapp/meta-api'
import { metaApiVersion } from '@/lib/whatsapp/meta-version'
import { parseQualityRating } from '@/lib/whatsapp/phone-health'

const t = getT('Api')
const META_ID = /^\d{5,25}$/

/** The state of the connection, checked with Meta now. */
export async function GET() {
  try {
    const { accountId } = await getCurrentAccount()
    const signup = signupSettings()
    const base = { signup: signup && { ...signup, version: metaApiVersion() } }

    const { data: config, error } = await supabaseAdmin()
      .from('whatsapp_config')
      .select(
        'phone_number_id, access_token, status, display_phone, verified_name, on_phone_app, last_registration_error, connected_at, mirror_inbound_media',
      )
      .eq('account_id', accountId)
      .maybeSingle()
    if (error) throw error
    if (!config) return NextResponse.json({ ...base, number: null })

    const number = {
      phone: config.display_phone,
      name: config.verified_name,
      onPhoneApp: config.on_phone_app,
      connectedAt: config.connected_at,
      keepMedia: config.mirror_inbound_media,
      quality: parseQualityRating(null),
      problem: config.status === 'connected' ? null : (config.last_registration_error ?? 'other'),
    }
    if (!number.problem) {
      try {
        const info = await verifyPhoneNumber({
          phoneNumberId: config.phone_number_id,
          accessToken: decrypt(config.access_token),
        })
        number.phone = info.display_phone_number ?? number.phone
        number.name = info.verified_name ?? number.name
        number.quality = parseQualityRating(info.quality_rating)
      } catch (err) {
        number.problem = connectErrorOf(err)
      }
    }
    return NextResponse.json({ ...base, number })
  } catch (err) {
    return toErrorResponse(err)
  }
}

/**
 * Connects a number: with the `code` from Meta's window, or with an
 * `access_token` while the window is not set up on this server.
 */
export async function POST(request: Request) {
  try {
    const { accountId, userId } = await requireRole('admin')
    const limit = await checkRateLimit(`whatsapp-admin:${userId}`, RATE_LIMITS.whatsappAdmin)
    if (!limit.success) return rateLimitResponse(limit)

    const body = await request.json().catch(() => ({}))
    const code = typeof body.code === 'string' && body.code ? body.code : undefined
    const accessToken =
      !signupSettings() && typeof body.access_token === 'string' && body.access_token.trim()
        ? body.access_token.trim()
        : undefined
    const wabaIds = Array.isArray(body.waba_ids) ? body.waba_ids.map(String).slice(0, 10) : []
    const phoneNumberId = String(body.phone_number_id ?? '')
    if (
      (!code && !accessToken) ||
      !META_ID.test(phoneNumberId) ||
      !wabaIds.length ||
      !wabaIds.every((id: string) => META_ID.test(id))
    ) {
      return NextResponse.json({ error: t('whatsappConfig.incomplete') }, { status: 400 })
    }

    return answer(
      await connectNumber(supabaseAdmin(), {
        accountId,
        userId,
        code,
        accessToken,
        phoneNumberId,
        wabaIds,
        onPhoneApp: body.on_phone_app === true,
      }),
    )
  } catch (err) {
    return toErrorResponse(err)
  }
}

export async function DELETE() {
  try {
    const { accountId } = await requireRole('admin')
    await disconnectNumber(supabaseAdmin(), accountId)
    return NextResponse.json({ success: true })
  } catch (err) {
    return toErrorResponse(err)
  }
}

function answer(result: ConnectResult) {
  if (result.ok) return NextResponse.json({ phone: result.phone, name: result.name })
  return NextResponse.json(
    {
      error: t(`whatsappConfig.errors.${result.error}`),
      code: result.error,
      detail: result.detail,
      saved: result.saved === true,
    },
    { status: result.error === 'taken' ? 409 : 400 },
  )
}
