// src/services/users.service.ts

import { $api } from '@/services/api'
import type { RegisterUserPayload, RegisterUserResponse } from '@/types/user'
import type {
  CreateRootUserPayload,
  UpdateUserPayload,
  UserMutationResponse,
  UsersListResponse,
} from '@/types/users'

export const usersService = {
  /**
   * Registers a new public tenant admin user via POST /users/register.
   */
  async register(payload: RegisterUserPayload): Promise<RegisterUserResponse> {
    return await $api<RegisterUserResponse>('/users/register', {
      method: 'POST',
      body: payload,
    })
  },

  async getAll(limit = 1000, offset = 0): Promise<UsersListResponse> {
    return await $api<UsersListResponse>('/users/all', {
      query: { limit, offset },
    })
  },

  async createByRoot(payload: CreateRootUserPayload): Promise<UserMutationResponse> {
    return await $api<UserMutationResponse>('/users/register/root', {
      method: 'POST',
      body: payload,
    })
  },

  async update(userId: string, payload: UpdateUserPayload): Promise<UserMutationResponse> {
    return await $api<UserMutationResponse>(`/users/update/${userId}`, {
      method: 'PUT',
      body: payload,
    })
  },

  async remove(userId: string): Promise<UserMutationResponse> {
    return await $api<UserMutationResponse>(`/users/delete/${userId}`, {
      method: 'DELETE',
    })
  },
}
