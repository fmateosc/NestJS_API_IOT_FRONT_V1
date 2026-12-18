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

export interface EmqxNodeInfo {
  node: string
  node_status?: string
  version?: string
  otp_release?: string
  uptime?: number
  memory_total?: number | string
  memory_used?: number | string
  load1?: string | number
  load5?: string | number
  load15?: string | number
  connections?: number
  live_connections?: number
  max_fds?: number
  process_available?: number
  process_used?: number
  [key: string]: unknown
}

export interface EmqxMonitorCurrent {
  node?: string
  received_msg_rate?: number
  sent_msg_rate?: number
  dropped_msg_rate?: number
  connections?: number
  live_connections?: number
  topics?: number
  subscriptions?: number
  retained_msg_count?: number
  [key: string]: unknown
}

export interface GetEmqxBrokerMetricsResponse {
  status: boolean
  message: string
  collectedAt: string
  nodes: EmqxNodeInfo[]
  monitor: EmqxMonitorCurrent | null
  stats: Record<string, number>
  metrics: Record<string, number>
}

export interface EmqxTopicItem {
  topic: string
  node?: string
  [key: string]: unknown
}

export interface GetEmqxTopicsResponse {
  status: boolean
  message: string
  topics: EmqxTopicItem[]
}

export interface EmqxBridgeItem {
  id?: string
  name: string
  type: string
  enable: boolean
  status?: string
  local_topic?: string
  url?: string
  [key: string]: unknown
}

export interface GetEmqxBridgesResponse {
  status: boolean
  message: string
  bridges: EmqxBridgeItem[]
}

export interface EmqxClientSubscription {
  topic: string
  qos: number
  nl?: number
  rap?: number
  rh?: number
  [key: string]: unknown
}

export interface GetEmqxClientSubscriptionsResponse {
  status: boolean
  message: string
  subscriptions: EmqxClientSubscription[]
}

export type EmqxBanAs = 'clientid' | 'username' | 'peerhost'

export interface EmqxBannedItem {
  as: EmqxBanAs
  who: string
  by?: string
  reason?: string
  at?: number | string
  until?: number | string
}

export interface GetEmqxBannedResponse {
  status: boolean
  message: string
  banned: EmqxBannedItem[]
}
