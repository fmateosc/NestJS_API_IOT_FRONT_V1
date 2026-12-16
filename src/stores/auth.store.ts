import { defineStore } from 'pinia'
import { authService } from '@/services/auth.service'
import type { LoginPayload } from '@/types/auth'
import type { User } from '@/types/user'
import { isTokenValid } from '@/utils/auth'

export const useAuthStore = defineStore('auth', () => {
  const accessToken = useCookie<string | null>('accessToken', { default: () => null })
  const userData = useCookie<User | null>('userData', { default: () => null })
  const pending2FAUserId = ref<string | null>(null)

  const user = computed(() => userData.value)
  const isAuthenticated = computed(() => isTokenValid(accessToken.value))
  const isRoot = computed(() => userData.value?.userAccess === 'ROOT')

  const setSession = (token: string, userObj: User) => {
    accessToken.value = token
    userData.value = userObj
    pending2FAUserId.value = null
  }

  const clearPending2FA = () => {
    pending2FAUserId.value = null
  }

  const logout = () => {
    accessToken.value = null
    userData.value = null
    pending2FAUserId.value = null
  }

  const login = async (payload: LoginPayload) => {
    const response = await authService.login(payload)

    if (response.requires2FA && response.userId) {
      pending2FAUserId.value = response.userId

      return {
        requires2FA: true,
        message: response.message || 'Se ha enviado un código de verificación a tu correo.',
      }
    }

    if (!response.accessToken || !response.user)
      throw new Error('Respuesta de inicio de sesión inválida.')

    setSession(response.accessToken, response.user)

    return {
      requires2FA: false,
      message: '',
    }
  }

  const verify2FA = async (code: string) => {
    if (!pending2FAUserId.value)
      throw new Error('No hay una verificación en dos pasos pendiente.')

    const response = await authService.verify2FA({
      userId: pending2FAUserId.value,
      code,
    })

    if (!response.accessToken || !response.user)
      throw new Error('No se pudo completar la verificación 2FA.')

    setSession(response.accessToken, response.user)
  }

  const resend2FA = async () => {
    if (!pending2FAUserId.value)
      throw new Error('No hay una verificación en dos pasos pendiente.')

    return await authService.resend2FA({
      userId: pending2FAUserId.value,
    })
  }

  return {
    accessToken,
    user,
    isAuthenticated,
    isRoot,
    pending2FAUserId,
    login,
    verify2FA,
    resend2FA,
    clearPending2FA,
    logout,
  }
})
