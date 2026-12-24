// src/services/logs.service.ts

import { $api } from '@/services/api'
import type {
  LogLevel,
  LogsListResponse,
  PurgeLogsResponse,
  QueryLogsParams,
} from '@/types/logs'

export const logsService = {
  async getAll(params: QueryLogsParams = {}): Promise<LogsListResponse> {
    const query: Record<string, string | number> = {}

    if (params.limit !== undefined)
      query.limit = params.limit
    if (params.offset !== undefined)
      query.offset = params.offset
    if (params.level)
      query.level = params.level
    if (params.source?.trim())
      query.source = params.source.trim()
    if (params.action?.trim())
      query.action = params.action.trim()
    if (params.search?.trim())
      query.search = params.search.trim()
    if (params.from)
      query.from = params.from
    if (params.to)
      query.to = params.to

    return await $api<LogsListResponse>('/logs', { query })
  },

  async purge(olderThanDays = 30, level?: LogLevel): Promise<PurgeLogsResponse> {
    const query: Record<string, string | number> = { olderThanDays }
    if (level)
      query.level = level

    return await $api<PurgeLogsResponse>('/logs/purge', {
      method: 'DELETE',
      query,
    })
  },
}
