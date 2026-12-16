<script setup lang="ts">
import type { VForm } from 'vuetify/components/VForm'
import { extractApiErrorMessage } from '@/services/api'
import { useAuthStore } from '@/stores/auth.store'
import { useGenerateImageVariant } from '@core/composable/useGenerateImageVariant'
import authV2LoginIllustrationBorderedDark from '@images/pages/auth-v2-login-illustration-bordered-dark.png'
import authV2LoginIllustrationBorderedLight from '@images/pages/auth-v2-login-illustration-bordered-light.png'
import authV2LoginIllustrationDark from '@images/pages/auth-v2-login-illustration-dark.png'
import authV2LoginIllustrationLight from '@images/pages/auth-v2-login-illustration-light.png'
import authV2TwoStepIllustrationDark from '@images/pages/auth-v2-two-step-illustration-dark.png'
import authV2TwoStepIllustrationLight from '@images/pages/auth-v2-two-step-illustration-light.png'
import authV2MaskDark from '@images/pages/misc-mask-dark.png'
import authV2MaskLight from '@images/pages/misc-mask-light.png'
import { VNodeRenderer } from '@layouts/components/VNodeRenderer'
import { themeConfig } from '@themeConfig'

definePage({
  alias: '/auth/login',
  meta: {
    layout: 'blank',
    public: true,
  },
})

const authStore = useAuthStore()
const router = useRouter()
const route = useRoute()

const refLoginForm = ref<VForm>()
const refOtpForm = ref<VForm>()

const form = ref({
  username: '',
  password: '',
})

const otpCode = ref('')
const isPasswordVisible = ref(false)
const isSubmitting = ref(false)
const isResending = ref(false)
const resendCooldown = ref(0)
const isTwoFactorStep = ref(false)
const errorMessage = ref('')
const infoMessage = ref('')
const errorAlertType = ref<'error' | 'warning'>('error')

let cooldownTimer: ReturnType<typeof setInterval> | null = null

const authThemeImg = useGenerateImageVariant(
  authV2LoginIllustrationLight,
  authV2LoginIllustrationDark,
  authV2LoginIllustrationBorderedLight,
  authV2LoginIllustrationBorderedDark,
  true,
)

const twoStepThemeImg = useGenerateImageVariant(
  authV2TwoStepIllustrationLight,
  authV2TwoStepIllustrationDark,
)

const authThemeMask = useGenerateImageVariant(authV2MaskLight, authV2MaskDark)

const currentIllustration = computed(() =>
  isTwoFactorStep.value ? twoStepThemeImg.value : authThemeImg.value,
)

const usernameRules = [
  (v: string) => !!v?.trim() || 'El nombre de usuario es obligatorio.',
]

const passwordRules = [
  (v: string) => !!v || 'La contraseña es obligatoria.',
]

const otpRules = [
  (v: string) => !!v?.trim() || 'Introduce el código de 6 dígitos.',
  (v: string) => /^\d{6}$/.test(v.trim()) || 'El código debe tener exactamente 6 dígitos.',
]

const stopCooldown = () => {
  if (cooldownTimer) {
    clearInterval(cooldownTimer)
    cooldownTimer = null
  }
}

const startCooldown = (seconds = 30) => {
  stopCooldown()
  resendCooldown.value = seconds

  cooldownTimer = setInterval(() => {
    if (resendCooldown.value <= 1) {
      resendCooldown.value = 0
      stopCooldown()

      return
    }

    resendCooldown.value -= 1
  }, 1000)
}

onBeforeUnmount(() => {
  stopCooldown()
})

const redirectAfterLogin = async () => {
  const target = typeof route.query.to === 'string' && route.query.to.startsWith('/')
    ? route.query.to
    : '/'

  await router.replace(target)
}

const mapLoginError = (err: unknown): { message: string; type: 'error' | 'warning' } => {
  const raw = extractApiErrorMessage(err, 'No se pudo iniciar sesión. Inténtalo de nuevo.')
  const normalized = raw.toLowerCase()

  if (normalized.includes('not verified')) {
    return {
      type: 'warning',
      message: 'Tu cuenta aún no está verificada. Revisa tu bandeja de entrada o carpeta de SPAM y abre el enlace de confirmación.',
    }
  }

  if (normalized.includes('invalid username or password')) {
    return {
      type: 'error',
      message: 'Nombre de usuario o contraseña incorrectos.',
    }
  }

  if (normalized.includes('invalid or expired verification code')) {
    return {
      type: 'error',
      message: 'El código de verificación es incorrecto o ha expirado.',
    }
  }

  return {
    type: 'error',
    message: raw,
  }
}

const onLoginSubmit = async () => {
  errorMessage.value = ''
  infoMessage.value = ''

  const validation = await refLoginForm.value?.validate()
  if (!validation?.valid)
    return

  isSubmitting.value = true

  try {
    const result = await authStore.login({
      username: form.value.username.trim().toLowerCase(),
      password: form.value.password,
    })

    if (result.requires2FA) {
      isTwoFactorStep.value = true
      otpCode.value = ''
      infoMessage.value = 'Hemos enviado un código de 6 dígitos a tu correo electrónico. Caduca en 15 minutos.'
      startCooldown(30)

      return
    }

    await redirectAfterLogin()
  }
  catch (err) {
    const mapped = mapLoginError(err)

    errorAlertType.value = mapped.type
    errorMessage.value = mapped.message
  }
  finally {
    isSubmitting.value = false
  }
}

const onVerifyTwoFactor = async () => {
  errorMessage.value = ''

  const validation = await refOtpForm.value?.validate()
  if (!validation?.valid)
    return

  isSubmitting.value = true

  try {
    await authStore.verify2FA(otpCode.value.trim())
    await redirectAfterLogin()
  }
  catch (err) {
    const mapped = mapLoginError(err)

    errorAlertType.value = mapped.type
    errorMessage.value = mapped.message
  }
  finally {
    isSubmitting.value = false
  }
}

const onResendTwoFactor = async () => {
  if (resendCooldown.value > 0 || isResending.value)
    return

  errorMessage.value = ''
  isResending.value = true

  try {
    await authStore.resend2FA()
    infoMessage.value = 'Se ha enviado un nuevo código de verificación a tu correo electrónico.'
    startCooldown(30)
  }
  catch (err) {
    const mapped = mapLoginError(err)

    errorAlertType.value = mapped.type
    errorMessage.value = mapped.message
  }
  finally {
    isResending.value = false
  }
}

const backToLogin = () => {
  stopCooldown()
  resendCooldown.value = 0
  authStore.clearPending2FA()
  isTwoFactorStep.value = false
  otpCode.value = ''
  errorMessage.value = ''
  infoMessage.value = ''
}
</script>

<template>
  <RouterLink to="/">
    <div class="auth-logo d-flex align-center gap-x-3">
      <VNodeRenderer :nodes="themeConfig.app.logo" />
      <h1 class="auth-title">
        {{ themeConfig.app.title }}
      </h1>
    </div>
  </RouterLink>

  <VRow
    no-gutters
    class="auth-wrapper bg-surface"
  >
    <VCol
      md="8"
      class="d-none d-md-flex"
    >
      <div class="position-relative bg-background w-100 me-0">
        <div
          class="d-flex align-center justify-center w-100 h-100"
          style="padding-inline: 6.25rem;"
        >
          <VImg
            max-width="560"
            :src="currentIllustration"
            class="auth-illustration mt-16 mb-2"
          />
        </div>

        <img
          class="auth-footer-mask flip-in-rtl"
          :src="authThemeMask"
          alt="auth-footer-mask"
          height="280"
          width="100"
        >
      </div>
    </VCol>

    <VCol
      cols="12"
      md="4"
      class="auth-card-v2 d-flex align-center justify-center"
    >
      <VCard
        flat
        :max-width="500"
        class="mt-12 mt-sm-0 pa-6 w-100"
      >
        <template v-if="!isTwoFactorStep">
          <VCardText>
            <h4 class="text-h4 mb-1">
              Bienvenido a <span class="text-capitalize">{{ themeConfig.app.title }}</span> 👋🏻
            </h4>
            <p class="mb-0">
              Inicia sesión con tu cuenta para gestionar tus dispositivos de riego IoT.
            </p>
          </VCardText>

          <VCardText>
            <VAlert
              v-if="errorMessage"
              :type="errorAlertType"
              variant="tonal"
              closable
              class="mb-4"
              @click:close="errorMessage = ''"
            >
              {{ errorMessage }}
            </VAlert>

            <VForm
              ref="refLoginForm"
              @submit.prevent="onLoginSubmit"
            >
              <VRow>
                <VCol cols="12">
                  <AppTextField
                    v-model="form.username"
                    autofocus
                    label="Nombre de usuario"
                    placeholder="usuario123"
                    autocapitalize="off"
                    autocomplete="username"
                    :rules="usernameRules"
                    :disabled="isSubmitting"
                  />
                </VCol>

                <VCol cols="12">
                  <AppTextField
                    v-model="form.password"
                    label="Contraseña"
                    placeholder="············"
                    :type="isPasswordVisible ? 'text' : 'password'"
                    autocomplete="current-password"
                    :append-inner-icon="isPasswordVisible ? 'tabler-eye-off' : 'tabler-eye'"
                    :rules="passwordRules"
                    :disabled="isSubmitting"
                    @click:append-inner="isPasswordVisible = !isPasswordVisible"
                  />

                  <div class="d-flex align-center flex-wrap justify-end my-4">
                    <RouterLink
                      class="text-primary"
                      to="/forgot-password"
                    >
                      ¿Olvidaste tu contraseña?
                    </RouterLink>
                  </div>

                  <VBtn
                    block
                    type="submit"
                    :loading="isSubmitting"
                    :disabled="isSubmitting"
                  >
                    Iniciar sesión
                  </VBtn>
                </VCol>

                <VCol
                  cols="12"
                  class="text-body-1 text-center"
                >
                  <span class="d-inline-block">
                    ¿Nuevo en la plataforma?
                  </span>
                  <RouterLink
                    class="text-primary ms-1 d-inline-block text-body-1"
                    to="/register"
                  >
                    Crear una cuenta
                  </RouterLink>
                </VCol>
              </VRow>
            </VForm>
          </VCardText>
        </template>

        <template v-else>
          <VCardText>
            <h4 class="text-h4 mb-1">
              Verificación en dos pasos 🔐
            </h4>
            <p class="mb-0">
              Introduce el código de 6 dígitos que hemos enviado a tu correo electrónico.
            </p>
          </VCardText>

          <VCardText>
            <VAlert
              v-if="infoMessage"
              type="info"
              variant="tonal"
              class="mb-4"
            >
              {{ infoMessage }}
            </VAlert>

            <VAlert
              v-if="errorMessage"
              :type="errorAlertType"
              variant="tonal"
              closable
              class="mb-4"
              @click:close="errorMessage = ''"
            >
              {{ errorMessage }}
            </VAlert>

            <VForm
              ref="refOtpForm"
              @submit.prevent="onVerifyTwoFactor"
            >
              <VRow>
                <VCol cols="12">
                  <AppTextField
                    v-model="otpCode"
                    autofocus
                    label="Código de verificación"
                    placeholder="123456"
                    maxlength="6"
                    inputmode="numeric"
                    autocomplete="one-time-code"
                    :rules="otpRules"
                    :disabled="isSubmitting"
                  />
                </VCol>

                <VCol cols="12">
                  <VBtn
                    block
                    type="submit"
                    :loading="isSubmitting"
                    :disabled="isSubmitting"
                  >
                    Verificar e iniciar sesión
                  </VBtn>
                </VCol>

                <VCol
                  cols="12"
                  class="text-center"
                >
                  <div class="d-flex align-center justify-center flex-wrap gap-2">
                    <span class="text-body-1">¿No recibiste el código?</span>
                    <VBtn
                      variant="text"
                      size="small"
                      :loading="isResending"
                      :disabled="resendCooldown > 0 || isResending"
                      @click="onResendTwoFactor"
                    >
                      {{ resendCooldown > 0 ? `Reenviar en ${resendCooldown}s` : 'Reenviar código' }}
                    </VBtn>
                  </div>
                </VCol>

                <VCol
                  cols="12"
                  class="text-center"
                >
                  <VBtn
                    variant="text"
                    color="secondary"
                    prepend-icon="tabler-chevron-left"
                    @click="backToLogin"
                  >
                    Volver al inicio de sesión
                  </VBtn>
                </VCol>
              </VRow>
            </VForm>
          </VCardText>
        </template>
      </VCard>
    </VCol>
  </VRow>
</template>

<style lang="scss">
@use "@core/scss/template/pages/page-auth";
</style>
