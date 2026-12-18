// src/services/emqx.service.ts

import { $api } from '@/services/api'
import type {
  GetEmqxBrokerMetricsResponse,
  GetEmqxClientsResponse,
} from '@/types/emqx'

/**
 * @description Servicio de las vistas EMQX (solo ROOT).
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

  /**
   * Obtiene métricas globales, tasas en tiempo real y salud del nodo EMQX.
   */
  async getMetrics(): Promise<GetEmqxBrokerMetricsResponse> {
    return await $api<GetEmqxBrokerMetricsResponse>('/emqx/metrics')
  },
}
