import { describe, expect, it } from 'vitest'
import { readSignupMessage } from './embedded-signup'

const FACEBOOK = 'https://www.facebook.com'
const finish = (data: Record<string, unknown>, event = 'FINISH') =>
  JSON.stringify({ type: 'WA_EMBEDDED_SIGNUP', event, data })

describe('what Meta’s connection window reports', () => {
  it('reads version 5, including a number that stays on the phone', () => {
    const message = finish({
      phone_number_id: '111',
      messaging_account_ids: ['222', '333'],
      is_on_biz_app: true,
    })
    expect(readSignupMessage(FACEBOOK, message)).toEqual({
      phone_number_id: '111',
      waba_ids: ['222', '333'],
      on_phone_app: true,
    })
  })

  it('reads version 4', () => {
    expect(
      readSignupMessage(
        FACEBOOK,
        finish({ phone_number_id: '111', waba_id: '222' }, 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING'),
      ),
    ).toEqual({ phone_number_id: '111', waba_ids: ['222'], on_phone_app: true })
  })

  it('passes on an error the person saw', () => {
    expect(readSignupMessage(FACEBOOK, finish({ error_message: 'Number in use' }, 'CANCEL'))).toEqual({
      error: 'Number in use',
    })
  })

  it.each([
    ['another site', 'https://evilfacebook.com', finish({ phone_number_id: '1', waba_id: '2' })],
    ['a site that only looks like it', 'https://facebook.com.evil.test', finish({ phone_number_id: '1', waba_id: '2' })],
    ['no origin', 'null', finish({ phone_number_id: '1', waba_id: '2' })],
    ['other messages of Facebook', FACEBOOK, 'cb=1&x=2'],
    ['a window closed half way', FACEBOOK, finish({ current_step: 'PHONE' }, 'CANCEL')],
  ])('ignores %s', (_, origin, raw) => {
    expect(readSignupMessage(origin, raw)).toBeNull()
  })
})
