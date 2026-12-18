// src/services/emqx.service.ts

import { $api } from '@/services/api'
import type { GetEmqxClientsResponse } from '@/types/emqx'

/**
 * @description Servicio de la vista "Clientes EMQX" (solo ROOT).
 * Consulta la API propia, que a su vez lee el broker EMQX del VPS
 * (las API keys de EMQX nunca salen del backend).
 */
export const emqxService = {
  /**
   * Lista los clientes MQTT conectados actualmente al broker.
   */
  async getClients(): Promise<GetEmqxClientsResponse> {
    return await $api<GetEmqxClientsResponse>('/emqx/clients')
  },
}
