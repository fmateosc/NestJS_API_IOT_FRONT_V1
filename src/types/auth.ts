import type { User } from '@/types/user'

export interface LoginPayload {
  username: string
  password: string
}

export interface LoginResponse {
  accessToken?: string
  user?: User
  requires2FA?: boolean
  userId?: string
  message?: string
}

export interface Verify2FAPayload {
  userId: string
  code: string
}

export interface Resend2FAPayload {
  userId: string
}

export interface ForgotPasswordPayload {
  email: string
}

export interface GenericStatusResponse {
  status: boolean
  message: string
}
