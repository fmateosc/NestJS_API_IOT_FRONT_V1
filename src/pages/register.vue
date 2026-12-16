<script setup lang="ts">
import type { VForm } from 'vuetify/components/VForm'
import { extractApiErrorMessage } from '@/services/api'
import { usersService } from '@/services/users.service'
import { useGenerateImageVariant } from '@core/composable/useGenerateImageVariant'
import { emailValidator } from '@core/utils/validators'
import authV2RegisterIllustrationBorderedDark from '@images/pages/auth-v2-register-illustration-bordered-dark.png'
import authV2RegisterIllustrationBorderedLight from '@images/pages/auth-v2-register-illustration-bordered-light.png'
import authV2RegisterIllustrationDark from '@images/pages/auth-v2-register-illustration-dark.png'
import authV2RegisterIllustrationLight from '@images/pages/auth-v2-register-illustration-light.png'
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

const form = ref({
  username: '',
  userEmail: '',
  password: '',
  confirmPassword: '',
})

const isPasswordVisible = ref(false)
const isConfirmPasswordVisible = ref(false)
const isSubmitting = ref(false)
const errorMessage = ref('')
const successMessage = ref('')

const authThemeImg = useGenerateImageVariant(
  authV2RegisterIllustrationLight,
  authV2RegisterIllustrationDark,
  authV2RegisterIllustrationBorderedLight,
  authV2RegisterIllustrationBorderedDark,
  true,
)

const authThemeMask = useGenerateImageVariant(authV2MaskLight, authV2MaskDark)

// Reglas de validación alineadas con RegisterUserDto del backend
const usernameRules = [
  (v: string) => !!v?.trim() || 'El nombre de usuario es obligatorio.',
  (v: string) => v.length >= 4 || 'Debe tener al menos 4 caracteres.',
  (v: string) => v.length <= 16 || 'No puede superar los 16 caracteres.',
  (v: string) => /^[a-z0-9]+$/.test(v) || 'Solo se permiten letras minúsculas y números (sin espacios).',
]

const emailRules = [
  (v: string) => !!v?.trim() || 'El correo electrónico es obligatorio.',
  (v: string) => emailValidator(v.trim()) === true || 'Introduce un correo electrónico válido.',
]

const passwordRules = [
  (v: string) => !!v || 'La contraseña es obligatoria.',
  (v: string) => v.length >= 8 || 'Debe tener al menos 8 caracteres.',
  (v: string) => v.length <= 20 || 'No puede superar los 20 caracteres.',
  (v: string) =>
    /(?=.*\d)(?=.*[!@#$%^&*()[\]{}\-_+=|:;"'<>,./?\\])(?=.*[a-z])(?=.*[A-Z])/.test(v)
    || 'Debe incluir mayúscula, minúscula, número y un carácter especial.',
]

const confirmPasswordRules = [
  (v: string) => !!v || 'Confirma tu contraseña.',
  (v: string) => v === form.value.password || 'Las contraseñas no coinciden.',
]

const resetForm = () => {
  form.value = {
    username: '',
    userEmail: '',
    password: '',
    confirmPassword: '',
  }
  errorMessage.value = ''
  successMessage.value = ''
  refForm.value?.resetValidation()
}

const onSubmit = async () => {
  errorMessage.value = ''

  const validation = await refForm.value?.validate()
  if (!validation?.valid)
    return

  isSubmitting.value = true

  try {
    const response = await usersService.register({
      username: form.value.username.trim().toLowerCase(),
      userEmail: form.value.userEmail.trim(),
      password: form.value.password,
    })

    successMessage.value = response.message || 'Cuenta creada correctamente. Revisa tu correo electrónico para verificarla.'
  }
  catch (err) {
    errorMessage.value = extractApiErrorMessage(err, 'No se pudo completar el registro. Inténtalo de nuevo.')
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
            max-width="500"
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
            Crear cuenta 🚀
          </h4>
          <p class="mb-0">
            Registra tu cuenta de administrador para gestionar tus dispositivos IoT.
          </p>
        </VCardText>

        <VCardText v-if="successMessage">
          <VAlert
            type="success"
            variant="tonal"
            class="mb-6"
          >
            <template #title>
              ¡Registro completado!
            </template>
            <p class="mb-0">
              {{ successMessage }}
            </p>
          </VAlert>

          <div class="d-flex flex-column gap-3">
            <VBtn
              block
              to="/login"
            >
              Ir a iniciar sesión
            </VBtn>

            <VBtn
              block
              variant="tonal"
              color="secondary"
              @click="resetForm"
            >
              Registrar otro usuario
            </VBtn>
          </div>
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
                  v-model="form.username"
                  autofocus
                  label="Nombre de usuario"
                  placeholder="usuario123"
                  hint="De 4 a 16 caracteres: solo minúsculas y números"
                  persistent-hint
                  autocapitalize="off"
                  autocomplete="username"
                  :rules="usernameRules"
                  :disabled="isSubmitting"
                />
              </VCol>

              <VCol cols="12">
                <AppTextField
                  v-model="form.userEmail"
                  label="Correo electrónico"
                  type="email"
                  placeholder="correo@ejemplo.com"
                  autocomplete="email"
                  :rules="emailRules"
                  :disabled="isSubmitting"
                />
              </VCol>

              <VCol cols="12">
                <AppTextField
                  v-model="form.password"
                  label="Contraseña"
                  placeholder="············"
                  hint="8-20 caracteres, mayúscula, minúscula, número y carácter especial"
                  persistent-hint
                  :type="isPasswordVisible ? 'text' : 'password'"
                  autocomplete="new-password"
                  :append-inner-icon="isPasswordVisible ? 'tabler-eye-off' : 'tabler-eye'"
                  :rules="passwordRules"
                  :disabled="isSubmitting"
                  @click:append-inner="isPasswordVisible = !isPasswordVisible"
                />
              </VCol>

              <VCol cols="12">
                <AppTextField
                  v-model="form.confirmPassword"
                  label="Confirmar contraseña"
                  placeholder="············"
                  :type="isConfirmPasswordVisible ? 'text' : 'password'"
                  autocomplete="new-password"
                  :append-inner-icon="isConfirmPasswordVisible ? 'tabler-eye-off' : 'tabler-eye'"
                  :rules="confirmPasswordRules"
                  :disabled="isSubmitting"
                  @click:append-inner="isConfirmPasswordVisible = !isConfirmPasswordVisible"
                />
              </VCol>

              <VCol cols="12">
                <VBtn
                  block
                  type="submit"
                  :loading="isSubmitting"
                  :disabled="isSubmitting"
                >
                  Crear cuenta
                </VBtn>
              </VCol>

              <VCol
                cols="12"
                class="text-center text-base"
              >
                <span class="d-inline-block">
                  ¿Ya tienes una cuenta?
                </span>
                <RouterLink
                  class="text-primary ms-1 d-inline-block"
                  to="/login"
                >
                  Inicia sesión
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
