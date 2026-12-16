export interface GeneralSettings {
  id: string
  timezone: string
  emqxApiKey: string | null
  hasEmqxApiSecretKey: boolean
  emqxAppHost: string | null
  emqxAppPort: number | null
  mqttApiUser: string | null
  hasMqttApiPassword: boolean
  mqttApiPort: number | null
  apiCoreHost: string | null
  apiCorePort: number | null
  hasTelegramBotToken: boolean
  smtpHost: string | null
  smtpUser: string | null
  hasSmtpPassword: boolean
  smtpPort: number | null
  smtpSecure: boolean | null
  createdAt?: string
  updatedAt?: string
}

export interface GeneralSettingsPayload {
  timezone: string
  emqxApiKey?: string
  emqxApiSecretKey?: string
  emqxAppHost?: string
  emqxAppPort?: number
  mqttApiUser?: string
  mqttApiPassword?: string
  mqttApiPort?: number
  apiCoreHost?: string
  apiCorePort?: number
  telegramBotToken?: string
  smtpHost?: string
  smtpUser?: string
  smtpPassword?: string
  smtpPort?: number
  smtpSecure?: boolean
}

export interface GetSettingsResponse {
  status: boolean
  settings: GeneralSettings | null
}

export interface SaveSettingsResponse {
  status: boolean
  message: string
  settings: GeneralSettings
}
