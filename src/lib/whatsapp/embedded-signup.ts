// Meta's window in which a business chooses its number and approves the
// connection (Embedded Signup, version 5). Runs in the browser.

interface FacebookSdk {
  init(options: Record<string, unknown>): void
  login(
    done: (response: { authResponse?: { code?: string } | null }) => void,
    options: Record<string, unknown>,
  ): void
}
declare global {
  interface Window {
    FB?: FacebookSdk
    fbAsyncInit?: () => void
  }
}

export interface SignupWindow {
  appId: string
  configId: string
  version: string
}

export interface SignupChoice {
  code: string
  phone_number_id: string
  waba_ids: string[]
  on_phone_app: boolean
}

export class SignupError extends Error {
  constructor(readonly reason: 'window' | 'closed' | 'no_details' | 'meta', message = reason as string) {
    super(message)
  }
}

let loading: Promise<FacebookSdk> | null = null

/** Loaded ahead of the click: a browser blocks a window that opens too late after it. */
export function loadSignup({ appId, version }: SignupWindow): Promise<FacebookSdk> {
  loading ??= new Promise<FacebookSdk>((resolve, reject) => {
    window.fbAsyncInit = () => {
      window.FB!.init({ appId, version, autoLogAppEvents: false, xfbml: false })
      resolve(window.FB!)
    }
    const script = document.createElement('script')
    script.src = 'https://connect.facebook.net/en_US/sdk.js'
    script.async = true
    script.crossOrigin = 'anonymous'
    script.onerror = () => {
      loading = null
      script.remove()
      reject(new SignupError('window'))
    }
    document.body.append(script)
  })
  return loading
}

/** What the window reports. Ids arrive in a message, the code in the callback. */
export function readSignupMessage(
  origin: string,
  raw: unknown,
): Omit<SignupChoice, 'code'> | { error: string } | null {
  let host: string
  try {
    host = new URL(origin).hostname
  } catch {
    return null
  }
  if (host !== 'facebook.com' && !host.endsWith('.facebook.com')) return null
  let message: { type?: string; event?: string; data?: Record<string, unknown> }
  try {
    message = typeof raw === 'string' ? JSON.parse(raw) : (raw as typeof message)
  } catch {
    return null
  }
  if (message?.type !== 'WA_EMBEDDED_SIGNUP') return null
  const data = message.data ?? {}
  if (data.error_message) return { error: String(data.error_message) }
  const wabaIds = [
    ...(Array.isArray(data.messaging_account_ids) ? data.messaging_account_ids : []),
    ...(data.waba_id ? [data.waba_id] : []),
  ].map(String)
  if (!data.phone_number_id || !wabaIds.length) return null
  return {
    phone_number_id: String(data.phone_number_id),
    waba_ids: wabaIds,
    on_phone_app:
      data.is_on_biz_app === true || message.event === 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING',
  }
}

export async function openSignup(settings: SignupWindow): Promise<SignupChoice> {
  const sdk = await loadSignup(settings)
  return new Promise((resolve, reject) => {
    let code: string | undefined
    let choice: Omit<SignupChoice, 'code'> | undefined
    let timer: ReturnType<typeof setTimeout> | undefined

    const end = (act: () => void) => {
      window.removeEventListener('message', listen)
      clearTimeout(timer)
      act()
    }
    const finish = () => {
      if (code && choice) end(() => resolve({ code: code!, ...choice! }))
    }
    function listen(event: MessageEvent) {
      const read = readSignupMessage(event.origin, event.data)
      if (!read) return
      if ('error' in read) return end(() => reject(new SignupError('meta', read.error)))
      choice = read
      finish()
    }
    window.addEventListener('message', listen)
    sdk.login(
      (response) => {
        code = response.authResponse?.code
        if (!code) return end(() => reject(new SignupError('closed')))
        finish()
        // The code is good for 30 seconds only, so there is no point in waiting longer.
        timer = setTimeout(() => end(() => reject(new SignupError('no_details'))), 8000)
      },
      {
        config_id: settings.configId,
        response_type: 'code',
        override_default_response_type: true,
        extras: { version: 'v5', setup: {} },
      },
    )
  })
}
