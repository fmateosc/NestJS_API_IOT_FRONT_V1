// src/types/task.ts

export type TaskDay =
  | 'all'
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday'

export interface TaskOwnerSummary {
  id: string
  username: string
  userEmail?: string
  userFullName?: string | null
}

export interface TaskItem {
  id: string
  name: string
  status: boolean
  days: string[]
  time: string
  timeZone?: string | null
  topic: string
  command?: Record<string, any> | null
  createUserId?: TaskOwnerSummary | null
  createdAt?: string
  updatedAt?: string
}

export interface CreateTaskPayload {
  name: string
  status: boolean
  days: string[]
  time: string
  timeZone?: string
  topic: string
  command?: Record<string, any>
}

export type UpdateTaskPayload = Partial<CreateTaskPayload>

export interface TasksListResponse {
  limit: number
  offset: number
  count: number
  tasks: TaskItem[]
}

export interface TaskMutationResponse {
  status: boolean
  message: string
  task: TaskItem
}
