import { $api } from '@/services/api'
import type {
  ForgotPasswordPayload,
  GenericStatusResponse,
  LoginPayload,
  LoginResponse,
  Resend2FAPayload,
  Verify2FAPayload,
} from '@/types/auth'

export const authService = {
  /**
   * Authenticates a user with username and password via POST /auth/login.
   */
  async login(payload: LoginPayload): Promise<LoginResponse> {
    return await $api<LoginResponse>('/auth/login', {
      method: 'POST',
      body: payload,
    })
  },

  /**
   * Verifies the 6-digit 2FA OTP code via POST /auth/verify-2fa.
   */
  async verify2FA(payload: Verify2FAPayload): Promise<LoginResponse> {
    return await $api<LoginResponse>('/auth/verify-2fa', {
      method: 'POST',
      body: payload,
    })
  },

  /**
   * Requests a new 2FA verification code via POST /auth/resend-2fa.
   */
  async resend2FA(payload: Resend2FAPayload): Promise<GenericStatusResponse> {
    return await $api<GenericStatusResponse>('/auth/resend-2fa', {
      method: 'POST',
      body: payload,
    })
  },

  /**
   * Sends a password reset email via POST /auth/forgot-password.
   */
  async forgotPassword(payload: ForgotPasswordPayload): Promise<GenericStatusResponse> {
    return await $api<GenericStatusResponse>('/auth/forgot-password', {
      method: 'POST',
      body: payload,
    })
  },
}
