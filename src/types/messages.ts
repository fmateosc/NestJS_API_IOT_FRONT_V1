// src/types/messages.ts

export interface MessageEntry {
  id: string
  createdAt: string
  updatedAt: string
  qos: number
  topic: string
  clientid: string
  username: string | null
  event: string | null
  id_message: string
  payload: Record<string, any>
}

export interface MessagesQueryParams {
  limit?: number
  offset?: number
  clientid?: string
  topic?: string
  search?: string
  from?: string
  to?: string
}

export interface MessagesListResponse {
  status: boolean
  total: number
  limit: number
  offset: number
  messages: MessageEntry[]
}

export interface PurgeMessagesResponse {
  status: boolean
  deleted: number
}
