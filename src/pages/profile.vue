<script setup lang="ts">
import type { VForm } from 'vuetify/components/VForm'
import { extractApiErrorMessage } from '@/services/api'
import { profileService } from '@/services/profile.service'
import type { UserProfile } from '@/types/profile'

definePage({
  meta: {
    requiresAuth: true,
  },
})

const refForm = ref<VForm>()
const isLoading = ref(true)
const isSaving = ref(false)
const errorMessage = ref('')
const successMessage = ref('')
const infoMessage = ref('')

const showTelegramToken = ref(false)
const hasTelegramBotToken = ref(false)

const form = ref({
  avatar: '',
  country: 'ES',
  phone: '',
  emailEnableSend: false,
  telegramChatId: '',
  telegramBotToken: '',
  telegramEnableSend: false,
})

const countryOptions = [
  { title: 'España (ES)', value: 'ES' },
  { title: 'México (MX)', value: 'MX' },
  { title: 'Argentina (AR)', value: 'AR' },
  { title: 'Colombia (CO)', value: 'CO' },
  { title: 'Chile (CL)', value: 'CL' },
  { title: 'Perú (PE)', value: 'PE' },
  { title: 'Ecuador (EC)', value: 'EC' },
  { title: 'Bolivia (BO)', value: 'BO' },
  { title: 'Venezuela (VE)', value: 'VE' },
  { title: 'Uruguay (UY)', value: 'UY' },
  { title: 'Paraguay (PY)', value: 'PY' },
  { title: 'Costa Rica (CR)', value: 'CR' },
  { title: 'Panamá (PA)', value: 'PA' },
  { title: 'Rep. Dominicana (DO)', value: 'DO' },
  { title: 'Guatemala (GT)', value: 'GT' },
  { title: 'Honduras (HN)', value: 'HN' },
  { title: 'El Salvador (SV)', value: 'SV' },
  { title: 'Nicaragua (NI)', value: 'NI' },
  { title: 'Cuba (CU)', value: 'CU' },
  { title: 'Puerto Rico (PR)', value: 'PR' },
  { title: 'Estados Unidos (US)', value: 'US' },
  { title: 'Brasil (BR)', value: 'BR' },
  { title: 'Portugal (PT)', value: 'PT' },
  { title: 'Francia (FR)', value: 'FR' },
  { title: 'Alemania (DE)', value: 'DE' },
  { title: 'Italia (IT)', value: 'IT' },
  { title: 'Reino Unido (GB)', value: 'GB' },
]

const countryRules = [
  (v: string) => !v || /^[A-Z]{2}$/.test(v) || 'Código ISO de 2 letras mayúsculas (ej. ES).',
]

const phoneRules = [
  (v: string) => !v || /^\+[1-9]\d{1,14}$/.test(v) || 'Formato E.164 requerido (ej. +34612345678).',
]

const avatarUrl = computed(() => {
  const avatar = form.value.avatar.trim()

  return /^https?:\/\//.test(avatar) ? avatar : ''
})

const applyProfileToForm = (profile: UserProfile) => {
  form.value = {
    avatar: profile.avatar && profile.avatar !== 'sin-imagen.png' ? profile.avatar : '',
    country: profile.country || 'ES',
    phone: profile.phone || '',
    emailEnableSend: profile.emailEnableSend,
    telegramChatId: profile.telegramChatId || '',
    telegramBotToken: '',
    telegramEnableSend: profile.telegramEnableSend,
  }

  hasTelegramBotToken.value = profile.hasTelegramBotToken
}

const loadProfile = async () => {
  isLoading.value = true
  errorMessage.value = ''
  infoMessage.value = ''

  try {
    const response = await profileService.get()

    if (response.profile)
      applyProfileToForm(response.profile)
    else
      infoMessage.value = 'Todavía no tienes un perfil guardado. Completa los campos y guárdalo.'
  }
  catch (err) {
    errorMessage.value = extractApiErrorMessage(err, 'No se pudo cargar tu perfil.')
  }
  finally {
    isLoading.value = false
  }
}

const onSubmit = async () => {
  errorMessage.value = ''
  successMessage.value = ''

  const validation = await refForm.value?.validate()
  if (!validation?.valid)
    return

  isSaving.value = true

  try {
    const payload: Record<string, unknown> = {
      emailEnableSend: form.value.emailEnableSend,
      telegramEnableSend: form.value.telegramEnableSend,
    }

    const assignString = (key: string, val: string) => {
      const trimmed = val.trim()
      if (trimmed)
        payload[key] = trimmed
    }

    assignString('avatar', form.value.avatar)
    assignString('country', form.value.country.toUpperCase())
    assignString('phone', form.value.phone)
    assignString('telegramChatId', form.value.telegramChatId)

    // El token solo se envía si el usuario escribió uno nuevo (vacío = conservar)
    assignString('telegramBotToken', form.value.telegramBotToken)

    const response = await profileService.update(payload)

    applyProfileToForm(response.profile)
    infoMessage.value = ''
    successMessage.value = response.message || 'Perfil guardado correctamente.'
  }
  catch (err) {
    errorMessage.value = extractApiErrorMessage(err, 'No se pudo guardar el perfil.')
  }
  finally {
    isSaving.value = false
  }
}

onMounted(() => {
  loadProfile()
})
</script>

<template>
  <div>
    <div class="d-flex align-center justify-space-between flex-wrap gap-4 mb-6">
      <div>
        <h4 class="text-h4 mb-1">
          Mi Perfil
        </h4>
        <p class="text-body-1 mb-0">
          Datos personales y preferencias de notificación de tu cuenta.
        </p>
      </div>

      <VBtn
        variant="tonal"
        color="secondary"
        prepend-icon="tabler-refresh"
        :loading="isLoading"
        :disabled="isLoading || isSaving"
        @click="loadProfile"
      >
        Recargar
      </VBtn>
    </div>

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
      type="error"
      variant="tonal"
      closable
      class="mb-4"
      @click:close="errorMessage = ''"
    >
      {{ errorMessage }}
    </VAlert>

    <VAlert
      v-if="successMessage"
      type="success"
      variant="tonal"
      closable
      class="mb-4"
      @click:close="successMessage = ''"
    >
      {{ successMessage }}
    </VAlert>

    <VCard
      v-if="isLoading"
      class="pa-6"
    >
      <VSkeletonLoader type="article, actions" />
    </VCard>

    <VForm
      v-else
      ref="refForm"
      @submit.prevent="onSubmit"
    >
      <VRow>
        <!-- Datos personales -->
        <VCol
          cols="12"
          md="6"
        >
          <VCard class="h-100">
            <VCardItem>
              <template #prepend>
                <VAvatar
                  color="primary"
                  variant="tonal"
                  rounded
                >
                  <VIcon icon="tabler-user-circle" />
                </VAvatar>
              </template>
              <VCardTitle>Datos personales</VCardTitle>
              <VCardSubtitle>Avatar, país y teléfono de contacto</VCardSubtitle>
            </VCardItem>

            <VCardText>
              <VRow>
                <VCol
                  cols="12"
                  class="d-flex align-center gap-4"
                >
                  <VAvatar
                    size="72"
                    rounded="lg"
                    color="secondary"
                    variant="tonal"
                  >
                    <VImg
                      v-if="avatarUrl"
                      :src="avatarUrl"
                      cover
                    />
                    <VIcon
                      v-else
                      icon="tabler-user"
                      size="40"
                    />
                  </VAvatar>
                  <div class="text-body-2 text-medium-emphasis">
                    Vista previa del avatar. Indica una URL de imagen en el campo inferior.
                  </div>
                </VCol>

                <VCol cols="12">
                  <AppTextField
                    v-model="form.avatar"
                    label="Avatar (URL de imagen)"
                    placeholder="https://ejemplo.com/mi-avatar.png"
                    :disabled="isSaving"
                  />
                </VCol>

                <VCol
                  cols="12"
                  sm="6"
                >
                  <AppCombobox
                    v-model="form.country"
                    label="País (ISO 3166-1 alfa-2)"
                    :items="countryOptions"
                    :rules="countryRules"
                    placeholder="ES"
                    :disabled="isSaving"
                  />
                </VCol>

                <VCol
                  cols="12"
                  sm="6"
                >
                  <AppTextField
                    v-model="form.phone"
                    label="Teléfono (E.164)"
                    placeholder="+34612345678"
                    :rules="phoneRules"
                    :disabled="isSaving"
                  />
                </VCol>
              </VRow>
            </VCardText>
          </VCard>
        </VCol>

        <!-- Notificaciones -->
        <VCol
          cols="12"
          md="6"
        >
          <VCard class="h-100">
            <VCardItem>
              <template #prepend>
                <VAvatar
                  color="warning"
                  variant="tonal"
                  rounded
                >
                  <VIcon icon="tabler-bell-ringing" />
                </VAvatar>
              </template>
              <VCardTitle>Notificaciones</VCardTitle>
              <VCardSubtitle>Canales por los que quieres recibir avisos</VCardSubtitle>
            </VCardItem>

            <VCardText>
              <VRow>
                <VCol cols="12">
                  <VSwitch
                    v-model="form.emailEnableSend"
                    label="Recibir notificaciones por correo electrónico"
                    color="primary"
                    inset
                    :disabled="isSaving"
                  />
                </VCol>

                <VCol cols="12">
                  <VDivider />
                </VCol>

                <VCol cols="12">
                  <VSwitch
                    v-model="form.telegramEnableSend"
                    label="Recibir notificaciones por Telegram"
                    color="primary"
                    inset
                    :disabled="isSaving"
                  />
                </VCol>

                <VCol
                  cols="12"
                  sm="6"
                >
                  <AppTextField
                    v-model="form.telegramChatId"
                    label="Chat ID de Telegram"
                    placeholder="123456789"
                    :disabled="isSaving || !form.telegramEnableSend"
                  />
                </VCol>

                <VCol
                  cols="12"
                  sm="6"
                >
                  <AppTextField
                    v-model="form.telegramBotToken"
                    :type="showTelegramToken ? 'text' : 'password'"
                    label="Token del Bot de Telegram"
                    :placeholder="hasTelegramBotToken ? '•••••••• (ya configurado; escribe para cambiar)' : '123456:ABC-DEF...'"
                    :append-inner-icon="showTelegramToken ? 'tabler-eye-off' : 'tabler-eye'"
                    :disabled="isSaving || !form.telegramEnableSend"
                    @click:append-inner="showTelegramToken = !showTelegramToken"
                  />
                </VCol>

                <VCol
                  v-if="hasTelegramBotToken"
                  cols="12"
                >
                  <VAlert
                    type="success"
                    variant="tonal"
                    density="compact"
                  >
                    Hay un token de bot guardado. Déjalo vacío para conservarlo.
                  </VAlert>
                </VCol>
              </VRow>
            </VCardText>
          </VCard>
        </VCol>

        <!-- Acciones -->
        <VCol cols="12">
          <div class="d-flex justify-end gap-4">
            <VBtn
              variant="tonal"
              color="secondary"
              :disabled="isSaving"
              @click="loadProfile"
            >
              Descartar cambios
            </VBtn>

            <VBtn
              type="submit"
              color="primary"
              :loading="isSaving"
              :disabled="isLoading"
            >
              Guardar perfil
            </VBtn>
          </div>
        </VCol>
      </VRow>
    </VForm>
  </div>
</template>
