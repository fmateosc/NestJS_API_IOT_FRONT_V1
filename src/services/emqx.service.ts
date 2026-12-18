// src/services/emqx.service.ts

import { $api } from '@/services/api'
import type {
  EmqxBanAs,
  EmqxBannedItem,
  GetEmqxBannedResponse,
  GetEmqxBridgesResponse,
  GetEmqxBrokerMetricsResponse,
  GetEmqxClientSubscriptionsResponse,
  GetEmqxClientsResponse,
  GetEmqxTopicsResponse,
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

  /**
   * Lista los tópicos activos en el clúster EMQX.
   */
  async getTopics(): Promise<GetEmqxTopicsResponse> {
    return await $api<GetEmqxTopicsResponse>('/emqx/topics')
  },

  /**
   * Lista los Data Bridges / Webhooks configurados en EMQX y su estado.
   */
  async getBridges(): Promise<GetEmqxBridgesResponse> {
    return await $api<GetEmqxBridgesResponse>('/emqx/bridges')
  },

  /**
   * Obtiene las suscripciones activas de un cliente MQTT.
   */
  async getClientSubscriptions(clientId: string): Promise<GetEmqxClientSubscriptionsResponse> {
    return await $api<GetEmqxClientSubscriptionsResponse>(
      `/emqx/clients/${encodeURIComponent(clientId)}/subscriptions`,
    )
  },

  /**
   * Desconecta/expulsa un cliente MQTT del broker.
   */
  async kickClient(clientId: string): Promise<{ status: boolean; message: string }> {
    return await $api<{ status: boolean; message: string }>(
      `/emqx/clients/${encodeURIComponent(clientId)}`,
      { method: 'DELETE' },
    )
  },

  /**
   * Lista la blacklist de EMQX.
   */
  async getBanned(): Promise<GetEmqxBannedResponse> {
    return await $api<GetEmqxBannedResponse>('/emqx/banned')
  },

  /**
   * Añade un baneo en EMQX.
   */
  async addBanned(payload: EmqxBannedItem): Promise<{ status: boolean; message: string }> {
    return await $api<{ status: boolean; message: string }>('/emqx/banned', {
      method: 'POST',
      body: payload,
    })
  },

  /**
   * Elimina un baneo en EMQX.
   */
  async removeBanned(as: EmqxBanAs, who: string): Promise<{ status: boolean; message: string }> {
    return await $api<{ status: boolean; message: string }>(
      `/emqx/banned/${encodeURIComponent(as)}/${encodeURIComponent(who)}`,
      { method: 'DELETE' },
    )
  },
}
