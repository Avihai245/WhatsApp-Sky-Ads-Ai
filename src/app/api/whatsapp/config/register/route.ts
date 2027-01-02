import { NextResponse } from 'next/server'
import { requireRole, toErrorResponse } from '@/lib/auth/account'
import { supabaseAdmin } from '@/lib/flows/admin-client'
import { getT } from '@/lib/i18n/translate'
import { checkRateLimit, rateLimitResponse, RATE_LIMITS } from '@/lib/rate-limit'
import { registerWithPin } from '@/lib/whatsapp/connect-number'

const t = getT('Api')

/** Finishes connecting a number that already had a PIN of its own. */
export async function POST(request: Request) {
  try {
    const { accountId, userId } = await requireRole('admin')
    const limit = await checkRateLimit(`whatsapp-admin:${userId}`, RATE_LIMITS.whatsappAdmin)
    if (!limit.success) return rateLimitResponse(limit)

    const { pin } = await request.json().catch(() => ({}))
    if (typeof pin !== 'string' || !/^\d{6}$/.test(pin)) {
      return NextResponse.json({ error: t('whatsappConfig.pinDigits') }, { status: 400 })
    }
    const result = await registerWithPin(supabaseAdmin(), accountId, pin)
    if (!result) return NextResponse.json({ error: t('common.notFound') }, { status: 404 })
    if (result.ok) return NextResponse.json({ phone: result.phone, name: result.name })
    return NextResponse.json(
      { error: t(`whatsappConfig.errors.${result.error}`), code: result.error, detail: result.detail },
      { status: 400 },
    )
  } catch (err) {
    return toErrorResponse(err)
  }
}
