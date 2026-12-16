import { ofetch } from 'ofetch'

const rawBaseUrl = import.meta.env.VITE_API_BASE_URL || '/api/v1'
const normalizedBaseUrl = rawBaseUrl.replace(/\/+$/, '')

export const $api = ofetch.create({
  baseURL: normalizedBaseUrl,
  async onRequest({ options }) {
    const accessToken = useCookie('accessToken').value
    if (accessToken) {
      // Backend AuthGuard lee req.headers['token'], y Swagger/estándar usa Authorization Bearer
      options.headers.set('token', accessToken)
      options.headers.set('Authorization', `Bearer ${accessToken}`)
    }
  },
})

/**
 * Extracts a human-readable error message from a NestJS / AllExceptionFilter response.
 */
export function extractApiErrorMessage(err: unknown, fallback = 'Ha ocurrido un error inesperado.'): string {
  if (!err || typeof err !== 'object')
    return fallback

  const fetchErr = err as {
    data?: {
      error?: { message?: string | string[] }
      message?: string | string[]
    }
    message?: string
  }

  const rawMessage = fetchErr.data?.error?.message ?? fetchErr.data?.message

  if (Array.isArray(rawMessage) && rawMessage.length > 0)
    return rawMessage.join(' ')

  if (typeof rawMessage === 'string' && rawMessage.trim().length > 0)
    return rawMessage

  if (typeof fetchErr.message === 'string' && fetchErr.message.trim().length > 0)
    return fetchErr.message

  return fallback
}
