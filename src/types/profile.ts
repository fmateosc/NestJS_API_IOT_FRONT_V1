// Proyección pública del perfil (la API nunca devuelve el telegramBotToken
// en claro; en su lugar expone el flag hasTelegramBotToken).
export interface UserProfile {
  id: string
  avatar: string | null
  country: string | null
  phone: string | null
  emailEnableSend: boolean
  telegramChatId: string | null
  hasTelegramBotToken: boolean
  telegramEnableSend: boolean
  createdAt?: string
  updatedAt?: string
}

export interface ProfilePayload {
  avatar?: string
  country?: string
  phone?: string
  emailEnableSend?: boolean
  telegramChatId?: string
  telegramBotToken?: string
  telegramEnableSend?: boolean
}

export interface GetProfileResponse {
  status: boolean
  message: string
  profile: UserProfile | null
}

export interface SaveProfileResponse {
  status: boolean
  message: string
  profile: UserProfile
}
