import { $api } from '@/services/api'
import type { RegisterUserPayload, RegisterUserResponse } from '@/types/user'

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
}
