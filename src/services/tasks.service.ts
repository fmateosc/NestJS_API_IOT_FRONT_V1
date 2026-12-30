// src/services/tasks.service.ts

import { $api } from '@/services/api'
import type {
  CreateTaskPayload,
  TaskItem,
  TaskMutationResponse,
  TasksListResponse,
  UpdateTaskPayload,
} from '@/types/task'

export interface TasksQueryParams {
  limit?: number
  offset?: number
  search?: string
}

export const tasksService = {
  async getAll(params: TasksQueryParams = {}): Promise<TasksListResponse> {
    const query: Record<string, string | number> = {}
    if (params.limit !== undefined)
      query.limit = params.limit
    if (params.offset !== undefined)
      query.offset = params.offset
    if (params.search?.trim())
      query.search = params.search.trim()

    return await $api<TasksListResponse>('/task/all', { query })
  },

  async getById(taskId: string): Promise<TaskItem> {
    return await $api<TaskItem>(`/task/find/${taskId}`)
  },

  async create(payload: CreateTaskPayload): Promise<TaskMutationResponse> {
    return await $api<TaskMutationResponse>('/task/create', {
      method: 'POST',
      body: payload,
    })
  },

  async update(taskId: string, payload: UpdateTaskPayload): Promise<TaskMutationResponse> {
    return await $api<TaskMutationResponse>(`/task/update/${taskId}`, {
      method: 'PUT',
      body: payload,
    })
  },

  async remove(taskId: string): Promise<TaskMutationResponse> {
    return await $api<TaskMutationResponse>(`/task/delete/${taskId}`, {
      method: 'DELETE',
    })
  },
}
