import { $api } from '@/services/api'
import type {
  GetProfileResponse,
  ProfilePayload,
  SaveProfileResponse,
} from '@/types/profile'

export const profileService = {
  /**
   * Fetches the authenticated user's profile (masked projection: the telegram
   * bot token is only exposed as the boolean flag `hasTelegramBotToken`).
   * `profile` is null when the user has no profile yet (it is created on the
   * first update).
   */
  async get(): Promise<GetProfileResponse> {
    return await $api<GetProfileResponse>('/profile', {
      method: 'GET',
    })
  },

  /**
   * Updates (or creates, on first save) the authenticated user's profile via
   * PUT /profile/update. Send `telegramBotToken` only when the user typed a
   * new value — an empty/absent field keeps the current one.
   */
  async update(payload: ProfilePayload): Promise<SaveProfileResponse> {
    return await $api<SaveProfileResponse>('/profile/update', {
      method: 'PUT',
      body: payload,
    })
  },
}
