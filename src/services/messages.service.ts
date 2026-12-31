// src/services/messages.service.ts

import { $api } from '@/services/api'
import type {
  MessagesListResponse,
  MessagesQueryParams,
  PurgeMessagesResponse,
} from '@/types/messages'

export const messagesService = {
  async getAll(params: MessagesQueryParams = {}): Promise<MessagesListResponse> {
    const query: Record<string, string | number> = {}
    if (params.limit !== undefined)
      query.limit = params.limit
    if (params.offset !== undefined)
      query.offset = params.offset
    if (params.clientid?.trim())
      query.clientid = params.clientid.trim()
    if (params.topic?.trim())
      query.topic = params.topic.trim()
    if (params.search?.trim())
      query.search = params.search.trim()
    if (params.from)
      query.from = params.from
    if (params.to)
      query.to = params.to

    return await $api<MessagesListResponse>('/messages', { query })
  },

  async purge(olderThanDays = 30): Promise<PurgeMessagesResponse> {
    return await $api<PurgeMessagesResponse>('/messages/purge', {
      method: 'DELETE',
      query: { olderThanDays },
    })
  },
}
