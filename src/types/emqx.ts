// src/types/emqx.ts

/**
 * Cliente MQTT conectado al clúster EMQX, tal como lo devuelve
 * el endpoint GET /emqx/clients de la API (que lo lee de EMQX /api/v5/clients).
 */
export interface EmqxClient {
  clientid: string
  username: string
  connected: boolean
  connected_at?: string
  disconnected_at?: string
  ip_address?: string
  port?: number
  proto_name?: string
  proto_ver?: number
  keepalive?: number
  subscriptions_cnt?: number
  recv_msg?: number
  send_msg?: number
  node?: string
  [key: string]: unknown
}

export interface EmqxClientsMeta {
  count: number
  limit: number
  page: number
  hasnext: boolean
}

export interface GetEmqxClientsResponse {
  status: boolean
  message: string
  clients: EmqxClient[]
  meta: EmqxClientsMeta | null
}
