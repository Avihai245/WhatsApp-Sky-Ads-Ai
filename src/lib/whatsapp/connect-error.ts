import { MetaApiError } from './meta-api'

/**
 * Why a number could not be connected, as the person should understand it.
 * The words are in `Api.whatsappConfig.errors` and `Settings.whatsapp.errors`.
 */
export type ConnectError =
  | 'expired'
  | 'permission'
  | 'pin'
  | 'pin_locked'
  | 'verify_number'
  | 'deleted_number'
  | 'restricted'
  | 'busy'
  | 'unreachable'
  | 'removed'
  | 'other'

const BY_CODE: Record<number, ConnectError> = {
  190: 'expired',
  10: 'permission',
  131005: 'permission',
  133005: 'pin',
  136025: 'pin',
  133008: 'pin_locked',
  133009: 'pin_locked',
  133006: 'verify_number',
  133015: 'deleted_number',
  131031: 'restricted',
  368: 'restricted',
}
const BUSY = new Set([1, 2, 4, 17, 32, 613, 80007, 130429, 131000, 133004, 133016])

export function connectErrorOf(err: unknown): ConnectError {
  if (!(err instanceof MetaApiError)) return 'unreachable'
  const code = err.code ?? 0
  if (BY_CODE[code]) return BY_CODE[code]
  if (code >= 200 && code <= 299) return 'permission'
  if (BUSY.has(code) || err.httpStatus >= 500) return 'busy'
  return 'other'
}
