<script setup lang="ts">
import type { VForm } from 'vuetify/components/VForm'
import { extractApiErrorMessage } from '@/services/api'
import { authService } from '@/services/auth.service'
import { useGenerateImageVariant } from '@core/composable/useGenerateImageVariant'
import { emailValidator } from '@core/utils/validators'
import authV2ForgotPasswordIllustrationDark from '@images/pages/auth-v2-forgot-password-illustration-dark.png'
import authV2ForgotPasswordIllustrationLight from '@images/pages/auth-v2-forgot-password-illustration-light.png'
import authV2MaskDark from '@images/pages/misc-mask-dark.png'
import authV2MaskLight from '@images/pages/misc-mask-light.png'
import { VNodeRenderer } from '@layouts/components/VNodeRenderer'
import { themeConfig } from '@themeConfig'

definePage({
  meta: {
    layout: 'blank',
    public: true,
  },
})

const refForm = ref<VForm>()
const email = ref('')
const isSubmitting = ref(false)
const errorMessage = ref('')
const successMessage = ref('')

const authThemeImg = useGenerateImageVariant(
  authV2ForgotPasswordIllustrationLight,
  authV2ForgotPasswordIllustrationDark,
)

const authThemeMask = useGenerateImageVariant(authV2MaskLight, authV2MaskDark)

const emailRules = [
  (v: string) => !!v?.trim() || 'El correo electrónico es obligatorio.',
  (v: string) => emailValidator(v.trim()) === true || 'Introduce un correo electrónico válido.',
]

const onSubmit = async () => {
  errorMessage.value = ''

  const validation = await refForm.value?.validate()
  if (!validation?.valid)
    return

  isSubmitting.value = true

  try {
    await authService.forgotPassword({
      email: email.value.trim(),
    })

    successMessage.value = 'Si existe una cuenta asociada a este correo electrónico, recibirás un enlace para restablecer tu contraseña. Revisa tu bandeja de entrada y la carpeta de SPAM.'
  }
  catch (err) {
    errorMessage.value = extractApiErrorMessage(err, 'No se pudo procesar la solicitud. Inténtalo de nuevo.')
  }
  finally {
    isSubmitting.value = false
  }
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
    class="auth-wrapper bg-surface"
    no-gutters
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
            max-width="368"
            :src="authThemeImg"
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
        <VCardText>
          <h4 class="text-h4 mb-1">
            ¿Olvidaste tu contraseña? 🔒
          </h4>
          <p class="mb-0">
            Introduce tu correo electrónico y te enviaremos un enlace para restablecerla.
          </p>
        </VCardText>

        <VCardText v-if="successMessage">
          <VAlert
            type="success"
            variant="tonal"
            class="mb-6"
          >
            {{ successMessage }}
          </VAlert>

          <VBtn
            block
            to="/login"
          >
            Volver al inicio de sesión
          </VBtn>
        </VCardText>

        <VCardText v-else>
          <VAlert
            v-if="errorMessage"
            type="error"
            variant="tonal"
            closable
            class="mb-4"
            @click:close="errorMessage = ''"
          >
            {{ errorMessage }}
          </VAlert>

          <VForm
            ref="refForm"
            @submit.prevent="onSubmit"
          >
            <VRow>
              <VCol cols="12">
                <AppTextField
                  v-model="email"
                  autofocus
                  label="Correo electrónico"
                  type="email"
                  placeholder="correo@ejemplo.com"
                  autocomplete="email"
                  :rules="emailRules"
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
                  Enviar enlace de recuperación
                </VBtn>
              </VCol>

              <VCol cols="12">
                <RouterLink
                  class="d-flex align-center justify-center"
                  to="/login"
                >
                  <VIcon
                    icon="tabler-chevron-left"
                    size="20"
                    class="me-1 flip-in-rtl"
                  />
                  <span>Volver al inicio de sesión</span>
                </RouterLink>
              </VCol>
            </VRow>
          </VForm>
        </VCardText>
      </VCard>
    </VCol>
  </VRow>
</template>

<style lang="scss">
@use "@core/scss/template/pages/page-auth";
</style>
