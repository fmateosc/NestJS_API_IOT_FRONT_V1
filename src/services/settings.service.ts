import { $api } from '@/services/api'
import type {
  GeneralSettings,
  GeneralSettingsPayload,
  GetSettingsResponse,
  SaveSettingsResponse,
} from '@/types/settings'

/**
 * Raw entity shape returned by legacy endpoints (GET /settings/exists and the
 * old PUT /settings/update response). The EncryptionTransformer decrypts
 * secrets on read, so the legacy payload carries them in plaintext — they are
 * only used here to derive the boolean `hasXxx` flags and are never kept.
 */
interface RawGeneralSettingsEntity {
  id: string
  timezone: string
  emqxApiKey?: string | null
  emqxApiSecretKey?: string | null
  emqxAppHost?: string | null
  emqxAppPort?: number | null
  mqttApiUser?: string | null
  mqttApiPassword?: string | null
  mqttApiPort?: number | null
  apiCoreHost?: string | null
  apiCorePort?: number | null
  telegramBotToken?: string | null
  smtpHost?: string | null
  smtpUser?: string | null
  smtpPassword?: string | null
  smtpPort?: number | null
  smtpSecure?: boolean | null
  createdAt?: string
  updatedAt?: string
}

const is404 = (err: unknown): boolean => {
  const e = err as { response?: { status?: number }; status?: number }

  return e?.response?.status === 404 || e?.status === 404
}

/**
 * Accepts both the new masked projection (hasXxx flags, no secrets) and the
 * legacy raw entity (plaintext secrets), and always returns the normalized
 * GeneralSettings shape the UI consumes. Plaintext secrets from the legacy
 * payload are converted to flags and discarded.
 */
function normalizeSettings(raw: GeneralSettings | RawGeneralSettingsEntity): GeneralSettings {
  const legacy = raw as RawGeneralSettingsEntity
  const masked = raw as GeneralSettings

  return {
    id: raw.id,
    timezone: raw.timezone,
    emqxApiKey: raw.emqxApiKey ?? null,
    hasEmqxApiSecretKey: masked.hasEmqxApiSecretKey ?? !!legacy.emqxApiSecretKey,
    emqxAppHost: raw.emqxAppHost ?? null,
    emqxAppPort: raw.emqxAppPort ?? null,
    mqttApiUser: raw.mqttApiUser ?? null,
    hasMqttApiPassword: masked.hasMqttApiPassword ?? !!legacy.mqttApiPassword,
    mqttApiPort: raw.mqttApiPort ?? null,
    apiCoreHost: raw.apiCoreHost ?? null,
    apiCorePort: raw.apiCorePort ?? null,
    hasTelegramBotToken: masked.hasTelegramBotToken ?? !!legacy.telegramBotToken,
    smtpHost: raw.smtpHost ?? null,
    smtpUser: raw.smtpUser ?? null,
    hasSmtpPassword: masked.hasSmtpPassword ?? !!legacy.smtpPassword,
    smtpPort: raw.smtpPort ?? null,
    smtpSecure: raw.smtpSecure ?? null,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  }
}

function normalizeGetResponse(response: GetSettingsResponse): GetSettingsResponse {
  return {
    ...response,
    settings: response.settings ? normalizeSettings(response.settings) : null,
  }
}

function normalizeSaveResponse(response: {
  status: boolean
  message?: string
  settings?: GeneralSettings | RawGeneralSettingsEntity
  setting?: RawGeneralSettingsEntity
}): SaveSettingsResponse {
  const raw = response.settings ?? response.setting

  if (!raw)
    throw new Error('El backend no devolvió la configuración guardada.')

  return {
    status: response.status,
    message: response.message ?? '',
    settings: normalizeSettings(raw),
  }
}

export const settingsService = {
  /**
   * Fetches the global system settings (ROOT only).
   * Tries the new masked GET /settings first; if the deployed backend is the
   * legacy one (404), falls back to GET /settings/exists and normalizes the
   * raw entity so secrets never reach the form.
   */
  async get(): Promise<GetSettingsResponse> {
    try {
      const response = await $api<GetSettingsResponse>('/settings', {
        method: 'GET',
      })

      return normalizeGetResponse(response)
    }
    catch (err) {
      if (!is404(err))
        throw err
    }

    const legacy = await $api<GetSettingsResponse>('/settings/exists', {
      method: 'GET',
    })

    return normalizeGetResponse(legacy)
  },

  /**
   * Creates initial global system settings (ROOT only) via POST /settings/register.
   */
  async create(payload: GeneralSettingsPayload): Promise<SaveSettingsResponse> {
    const response = await $api<SaveSettingsResponse>('/settings/register', {
      method: 'POST',
      body: payload,
    })

    return normalizeSaveResponse(response)
  },

  /**
   * Updates global system settings (ROOT only) via PUT /settings/update/:settingId.
   * Accepts both the new `settings` key and the legacy `setting` (singular) key.
   */
  async update(settingId: string, payload: Partial<GeneralSettingsPayload>): Promise<SaveSettingsResponse> {
    const response = await $api<{
      status: boolean
      message?: string
      settings?: GeneralSettings
      setting?: RawGeneralSettingsEntity
    }>(`/settings/update/${settingId}`, {
      method: 'PUT',
      body: payload,
    })

    return normalizeSaveResponse(response)
  },
}
