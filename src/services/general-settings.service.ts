// src/services/general-settings.service.ts

import { $api } from '@/services/api'
import type {
  GeneralSettingsAppPayload,
  GetGeneralSettingsAppResponse,
  SaveGeneralSettingsAppResponse,
} from '@/types/general-settings'

/**
 * Ajustes generales de la aplicación (marca, contacto y redes sociales).
 * El backend desplegado ya expone el módulo completo, así que no hace
 * falta capa de compatibilidad legacy.
 */
export const generalSettingsService = {
  /**
   * GET /general-settings — devuelve la configuración o `settings: null`
   * si aún no se ha dado de alta.
   */
  async get(): Promise<GetGeneralSettingsAppResponse> {
    return await $api<GetGeneralSettingsAppResponse>('/general-settings', {
      method: 'GET',
    })
  },

  /**
   * POST /general-settings/register — alta única (ROOT). El backend
   * rechaza con 400 si ya existe una configuración.
   */
  async create(payload: GeneralSettingsAppPayload): Promise<SaveGeneralSettingsAppResponse> {
    return await $api<SaveGeneralSettingsAppResponse>('/general-settings/register', {
      method: 'POST',
      body: payload,
    })
  },

  /**
   * PUT /general-settings/update/:settingId — actualización parcial (ROOT).
   */
  async update(settingId: string, payload: GeneralSettingsAppPayload): Promise<SaveGeneralSettingsAppResponse> {
    return await $api<SaveGeneralSettingsAppResponse>(`/general-settings/update/${settingId}`, {
      method: 'PUT',
      body: payload,
    })
  },
}
