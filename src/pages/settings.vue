<script setup lang="ts">
import type { VForm } from 'vuetify/components/VForm'
import { extractApiErrorMessage } from '@/services/api'
import { settingsService } from '@/services/settings.service'
import type { GeneralSettings, GeneralSettingsPayload } from '@/types/settings'

definePage({
  meta: {
    requiresRoot: true,
  },
})

const refForm = ref<VForm>()
const settingId = ref<string | null>(null)
const isLoading = ref(true)
const isSaving = ref(false)
const errorMessage = ref('')
const successMessage = ref('')
const infoMessage = ref('')

const showEmqxSecret = ref(false)
const showMqttPassword = ref(false)
const showSmtpPassword = ref(false)
const showTelegramToken = ref(false)

const secretFlags = ref({
  emqxApiSecretKey: false,
  mqttApiPassword: false,
  smtpPassword: false,
  telegramBotToken: false,
})

const form = ref({
  timezone: 'Europe/Madrid',
  apiCoreHost: 'api.iot.gammaautomations.es',
  apiCorePort: 3000 as number | string,
  emqxAppHost: 'localhost',
  emqxAppPort: 18083 as number | string,
  emqxApiKey: '',
  emqxApiSecretKey: '',
  mqttApiUser: 'emqx',
  mqttApiPassword: '',
  mqttApiPort: 1883 as number | string,
  smtpHost: 'smtp.resend.com',
  smtpPort: 465 as number | string,
  smtpSecure: true,
  smtpUser: 'resend',
  smtpPassword: '',
  telegramBotToken: '',
})

const timezoneOptions = [
  'Europe/Madrid',
  'Atlantic/Canary',
  'UTC',
  'America/Guayaquil',
  'America/La_Paz',
  'America/Bogota',
  'America/Mexico_City',
  'America/Argentina/Buenos_Aires',
]

const timezoneRules = [
  (v: string) => !!v?.trim() || 'La zona horaria es obligatoria.',
]

const mqttPasswordRules = [
  (v: string) => {
    if (!v)
      return true

    return /(?=.*\d)(?=.*[!@#$%^&*()[\]{}\-_+=|:;"'<>,./?\\])(?=.*[a-z])(?=.*[A-Z]).{8,20}/.test(v)
      || 'Debe tener 8-20 caracteres con mayúscula, minúscula, número y carácter especial.'
  },
]

const portRule = (v: number | string) => {
  if (v === '' || v === null || v === undefined)
    return true

  const num = Number(v)

  return (Number.isInteger(num) && num >= 1 && num <= 65535) || 'Puerto inválido (1-65535).'
}

const applySettingsToForm = (settings: GeneralSettings) => {
  settingId.value = settings.id

  form.value = {
    timezone: settings.timezone || 'Europe/Madrid',
    apiCoreHost: settings.apiCoreHost || '',
    apiCorePort: settings.apiCorePort ?? 3000,
    emqxAppHost: settings.emqxAppHost || '',
    emqxAppPort: settings.emqxAppPort ?? 18083,
    emqxApiKey: settings.emqxApiKey || '',
    emqxApiSecretKey: '',
    mqttApiUser: settings.mqttApiUser || '',
    mqttApiPassword: '',
    mqttApiPort: settings.mqttApiPort ?? 1883,
    smtpHost: settings.smtpHost || '',
    smtpPort: settings.smtpPort ?? 465,
    smtpSecure: settings.smtpSecure ?? true,
    smtpUser: settings.smtpUser || '',
    smtpPassword: '',
    telegramBotToken: '',
  }

  secretFlags.value = {
    emqxApiSecretKey: settings.hasEmqxApiSecretKey,
    mqttApiPassword: settings.hasMqttApiPassword,
    smtpPassword: settings.hasSmtpPassword,
    telegramBotToken: settings.hasTelegramBotToken,
  }
}

const loadSettings = async () => {
  isLoading.value = true
  errorMessage.value = ''
  infoMessage.value = ''

  try {
    const response = await settingsService.get()
    if (response.settings)
      applySettingsToForm(response.settings)
    else
      infoMessage.value = 'Todavía no hay una configuración guardada en el sistema. Completa los campos y guárdala.'
  }
  catch (err: any) {
    if (err?.response?.status === 404 || err?.status === 404) {
      infoMessage.value = 'El endpoint GET /settings no está disponible en el backend desplegado. Redespliega la API actualizada en Easypanel para habilitar la lectura de la configuración.'
    }
    else {
      errorMessage.value = extractApiErrorMessage(err, 'No se pudo cargar la configuración del sistema.')
    }
  }
  finally {
    isLoading.value = false
  }
}

const applyResendPreset = () => {
  form.value.smtpHost = 'smtp.resend.com'
  form.value.smtpPort = 465
  form.value.smtpSecure = true
  form.value.smtpUser = 'resend'
}

const buildPayload = (): GeneralSettingsPayload => {
  const payload: GeneralSettingsPayload = {
    timezone: form.value.timezone.trim(),
    smtpSecure: form.value.smtpSecure,
  }

  const assignString = (key: keyof GeneralSettingsPayload, val: string) => {
    const trimmed = val.trim()
    if (trimmed)
      (payload as unknown as Record<string, unknown>)[key] = trimmed
  }

  const assignPort = (key: keyof GeneralSettingsPayload, val: number | string) => {
    if (val === '' || val === null || val === undefined)
      return

    const parsed = Number(val)
    if (Number.isInteger(parsed))
      (payload as unknown as Record<string, unknown>)[key] = parsed
  }

  assignString('apiCoreHost', form.value.apiCoreHost)
  assignPort('apiCorePort', form.value.apiCorePort)
  assignString('emqxAppHost', form.value.emqxAppHost)
  assignPort('emqxAppPort', form.value.emqxAppPort)
  assignString('emqxApiKey', form.value.emqxApiKey)
  assignString('emqxApiSecretKey', form.value.emqxApiSecretKey)
  assignString('mqttApiUser', form.value.mqttApiUser)
  assignString('mqttApiPassword', form.value.mqttApiPassword)
  assignPort('mqttApiPort', form.value.mqttApiPort)
  assignString('smtpHost', form.value.smtpHost)
  assignPort('smtpPort', form.value.smtpPort)
  assignString('smtpUser', form.value.smtpUser)
  assignString('smtpPassword', form.value.smtpPassword)
  assignString('telegramBotToken', form.value.telegramBotToken)

  return payload
}

const onSubmit = async () => {
  errorMessage.value = ''
  successMessage.value = ''

  const validation = await refForm.value?.validate()
  if (!validation?.valid)
    return

  isSaving.value = true

  try {
    const payload = buildPayload()

    const response = settingId.value
      ? await settingsService.update(settingId.value, payload)
      : await settingsService.create(payload)

    applySettingsToForm(response.settings)
    infoMessage.value = ''
    successMessage.value = response.message || 'Configuración guardada correctamente.'
  }
  catch (err) {
    errorMessage.value = extractApiErrorMessage(err, 'No se pudo guardar la configuración.')
  }
  finally {
    isSaving.value = false
  }
}

onMounted(() => {
  loadSettings()
})
</script>

<template>
  <div>
    <div class="d-flex align-center justify-space-between flex-wrap gap-4 mb-6">
      <div>
        <h4 class="text-h4 mb-1">
          Configuración del Sistema
        </h4>
        <p class="text-body-1 mb-0">
          Parámetros globales de la API, Broker MQTT / EMQX, correo SMTP y notificaciones (solo ROOT).
        </p>
      </div>

      <VBtn
        variant="tonal"
        color="secondary"
        prepend-icon="tabler-refresh"
        :loading="isLoading"
        :disabled="isLoading || isSaving"
        @click="loadSettings"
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
        <!-- General y API Core -->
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
                  <VIcon icon="tabler-server-cog" />
                </VAvatar>
              </template>
              <VCardTitle>General y API Core</VCardTitle>
              <VCardSubtitle>Zona horaria y host principal del servidor</VCardSubtitle>
            </VCardItem>

            <VCardText>
              <VRow>
                <VCol cols="12">
                  <AppCombobox
                    v-model="form.timezone"
                    label="Zona horaria (IANA)"
                    :items="timezoneOptions"
                    placeholder="Europe/Madrid"
                    :rules="timezoneRules"
                    :disabled="isSaving"
                  />
                </VCol>

                <VCol
                  cols="12"
                  sm="8"
                >
                  <AppTextField
                    v-model="form.apiCoreHost"
                    label="Host API Core"
                    placeholder="api.iot.gammaautomations.es"
                    :disabled="isSaving"
                  />
                </VCol>

                <VCol
                  cols="12"
                  sm="4"
                >
                  <AppTextField
                    v-model="form.apiCorePort"
                    label="Puerto API"
                    type="number"
                    placeholder="3000"
                    :rules="[portRule]"
                    :disabled="isSaving"
                  />
                </VCol>
              </VRow>
            </VCardText>
          </VCard>
        </VCol>

        <!-- Notificaciones Telegram -->
        <VCol
          cols="12"
          md="6"
        >
          <VCard class="h-100">
            <VCardItem>
              <template #prepend>
                <VAvatar
                  color="info"
                  variant="tonal"
                  rounded
                >
                  <VIcon icon="tabler-brand-telegram" />
                </VAvatar>
              </template>
              <VCardTitle>Notificaciones Telegram</VCardTitle>
              <VCardSubtitle>Token opcional del bot de alertas</VCardSubtitle>
            </VCardItem>

            <VCardText>
              <VRow>
                <VCol cols="12">
                  <AppTextField
                    v-model="form.telegramBotToken"
                    label="Telegram Bot Token"
                    :placeholder="secretFlags.telegramBotToken ? '•••••••• (ya configurado; escribe para cambiar)' : '123456:ABC-DEF...'"
                    :type="showTelegramToken ? 'text' : 'password'"
                    :append-inner-icon="showTelegramToken ? 'tabler-eye-off' : 'tabler-eye'"
                    :disabled="isSaving"
                    @click:append-inner="showTelegramToken = !showTelegramToken"
                  />
                </VCol>

                <VCol
                  v-if="secretFlags.telegramBotToken"
                  cols="12"
                >
                  <VChip
                    size="small"
                    color="success"
                    variant="tonal"
                    prepend-icon="tabler-check"
                  >
                    Token guardado en BD (déjalo vacío para mantener el actual)
                  </VChip>
                </VCol>
              </VRow>
            </VCardText>
          </VCard>
        </VCol>

        <!-- Broker MQTT y API EMQX -->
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
                  <VIcon icon="tabler-broadcast" />
                </VAvatar>
              </template>
              <VCardTitle>Broker MQTT y EMQX</VCardTitle>
              <VCardSubtitle>Conexión al broker y API de administración</VCardSubtitle>
            </VCardItem>

            <VCardText>
              <VRow>
                <VCol
                  cols="12"
                  sm="8"
                >
                  <AppTextField
                    v-model="form.emqxAppHost"
                    label="Host EMQX"
                    placeholder="localhost"
                    :disabled="isSaving"
                  />
                </VCol>

                <VCol
                  cols="12"
                  sm="4"
                >
                  <AppTextField
                    v-model="form.emqxAppPort"
                    label="Puerto API EMQX"
                    type="number"
                    placeholder="18083"
                    :rules="[portRule]"
                    :disabled="isSaving"
                  />
                </VCol>

                <VCol
                  cols="12"
                  sm="6"
                >
                  <AppTextField
                    v-model="form.emqxApiKey"
                    label="EMQX API Key"
                    placeholder="API Key de EMQX"
                    :disabled="isSaving"
                  />
                </VCol>

                <VCol
                  cols="12"
                  sm="6"
                >
                  <AppTextField
                    v-model="form.emqxApiSecretKey"
                    label="EMQX API Secret Key"
                    :placeholder="secretFlags.emqxApiSecretKey ? '•••••••• (configurada)' : 'Secret Key'"
                    :type="showEmqxSecret ? 'text' : 'password'"
                    :append-inner-icon="showEmqxSecret ? 'tabler-eye-off' : 'tabler-eye'"
                    :disabled="isSaving"
                    @click:append-inner="showEmqxSecret = !showEmqxSecret"
                  />
                </VCol>

                <VCol
                  cols="12"
                  sm="5"
                >
                  <AppTextField
                    v-model="form.mqttApiUser"
                    label="Usuario MQTT"
                    placeholder="emqx"
                    :disabled="isSaving"
                  />
                </VCol>

                <VCol
                  cols="12"
                  sm="4"
                >
                  <AppTextField
                    v-model="form.mqttApiPassword"
                    label="Contraseña MQTT"
                    :placeholder="secretFlags.mqttApiPassword ? '•••••••• (configurada)' : 'Contraseña'"
                    :type="showMqttPassword ? 'text' : 'password'"
                    :append-inner-icon="showMqttPassword ? 'tabler-eye-off' : 'tabler-eye'"
                    :rules="mqttPasswordRules"
                    :disabled="isSaving"
                    @click:append-inner="showMqttPassword = !showMqttPassword"
                  />
                </VCol>

                <VCol
                  cols="12"
                  sm="3"
                >
                  <AppTextField
                    v-model="form.mqttApiPort"
                    label="Puerto MQTT"
                    type="number"
                    placeholder="1883"
                    :rules="[portRule]"
                    :disabled="isSaving"
                  />
                </VCol>
              </VRow>
            </VCardText>
          </VCard>
        </VCol>

        <!-- Correo SMTP -->
        <VCol
          cols="12"
          md="6"
        >
          <VCard class="h-100">
            <VCardItem>
              <template #prepend>
                <VAvatar
                  color="success"
                  variant="tonal"
                  rounded
                >
                  <VIcon icon="tabler-mail-cog" />
                </VAvatar>
              </template>
              <VCardTitle>Correo SMTP</VCardTitle>
              <VCardSubtitle>Envío de verificación, 2FA y recuperación</VCardSubtitle>

              <template #append>
                <VBtn
                  size="small"
                  variant="tonal"
                  color="primary"
                  :disabled="isSaving"
                  @click="applyResendPreset"
                >
                  Plantilla Resend
                </VBtn>
              </template>
            </VCardItem>

            <VCardText>
              <VRow>
                <VCol
                  cols="12"
                  sm="8"
                >
                  <AppTextField
                    v-model="form.smtpHost"
                    label="Servidor SMTP"
                    placeholder="smtp.resend.com"
                    :disabled="isSaving"
                  />
                </VCol>

                <VCol
                  cols="12"
                  sm="4"
                >
                  <AppTextField
                    v-model="form.smtpPort"
                    label="Puerto SMTP"
                    type="number"
                    placeholder="465"
                    :rules="[portRule]"
                    :disabled="isSaving"
                  />
                </VCol>

                <VCol
                  cols="12"
                  sm="6"
                >
                  <AppTextField
                    v-model="form.smtpUser"
                    label="Usuario SMTP"
                    placeholder="resend"
                    :disabled="isSaving"
                  />
                </VCol>

                <VCol
                  cols="12"
                  sm="6"
                >
                  <AppTextField
                    v-model="form.smtpPassword"
                    label="Contraseña / API Key SMTP"
                    :placeholder="secretFlags.smtpPassword ? '•••••••• (configurada; escribe para cambiar)' : 're_...'"
                    :type="showSmtpPassword ? 'text' : 'password'"
                    :append-inner-icon="showSmtpPassword ? 'tabler-eye-off' : 'tabler-eye'"
                    :disabled="isSaving"
                    @click:append-inner="showSmtpPassword = !showSmtpPassword"
                  />
                </VCol>

                <VCol cols="12">
                  <VSwitch
                    v-model="form.smtpSecure"
                    label="Usar conexión segura SSL/TLS (puerto 465)"
                    :disabled="isSaving"
                  />
                </VCol>
              </VRow>
            </VCardText>
          </VCard>
        </VCol>
      </VRow>

      <div class="d-flex justify-end mt-6">
        <VBtn
          type="submit"
          size="large"
          prepend-icon="tabler-device-floppy"
          :loading="isSaving"
          :disabled="isSaving"
        >
          {{ settingId ? 'Actualizar configuración' : 'Guardar configuración inicial' }}
        </VBtn>
      </div>
    </VForm>
  </div>
</template>
