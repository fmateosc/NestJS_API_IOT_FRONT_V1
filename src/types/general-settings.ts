// src/types/general-settings.ts

/**
 * Ajustes generales de la aplicación (marca, contacto y redes).
 * Refleja GeneralSettingsAppEntity del backend: no contiene secretos,
 * todos los campos son legibles tal cual.
 */
export interface GeneralSettingsApp {
  id: string
  timezone: string
  logo: string
  favicon: string
  applicationName: string
  siteDescription: string | null
  keywords: string | null
  copyright: string | null
  facebookUrl: string | null
  twitterUrl: string | null
  youtubeUrl: string | null
  contactAddress: string | null
  contactEmail: string | null
  phone: string | null
  createdAt?: string
  updatedAt?: string
}

/**
 * Payload de alta/actualización. Los campos nullable admiten '' como
 * señal de «borrar» (el decorador EmptyToNull del backend lo convierte
 * en null). Los NOT NULL (timezone, logo, favicon, applicationName) deben
 * enviarse siempre con valor.
 */
export interface GeneralSettingsAppPayload {
  timezone?: string
  logo?: string
  favicon?: string
  applicationName?: string
  siteDescription?: string
  keywords?: string
  copyright?: string
  facebookUrl?: string
  twitterUrl?: string
  youtubeUrl?: string
  contactAddress?: string
  contactEmail?: string
  phone?: string
}

export interface GetGeneralSettingsAppResponse {
  status: boolean
  message: string
  settings: GeneralSettingsApp | null
}

export interface SaveGeneralSettingsAppResponse {
  status: boolean
  message: string
  settings: GeneralSettingsApp
}
