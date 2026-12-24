// src/types/logs.ts

export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'fatal'

export interface LogEntry {
  id: string
  createdAt: string
  updatedAt: string
  level: LogLevel
  source: string
  action: string | null
  message: string
  metadata: Record<string, unknown> | null
  userId: string | null
  username: string | null
  deviceId: string | null
  ip: string | null
  fingerprint: string | null
  occurrences: number
}

export interface QueryLogsParams {
  limit?: number
  offset?: number
  level?: LogLevel
  source?: string
  action?: string
  search?: string
  from?: string
  to?: string
}

export interface LogsListResponse {
  status: boolean
  total: number
  limit: number
  offset: number
  logs: LogEntry[]
}

export interface PurgeLogsResponse {
  status: boolean
  deleted: number
}
