<script setup lang="ts">
import type { VForm } from 'vuetify/components/VForm'
import { extractApiErrorMessage } from '@/services/api'
import { generalSettingsService } from '@/services/general-settings.service'
import type { GeneralSettingsApp, GeneralSettingsAppPayload } from '@/types/general-settings'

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

const activeTab = ref('aplicacion')

const tabs = [
  { value: 'aplicacion', title: 'Aplicación', icon: 'tabler-app-window' },
  { value: 'apariencia', title: 'Apariencia', icon: 'tabler-palette' },
  { value: 'contacto', title: 'Contacto', icon: 'tabler-address-book' },
  { value: 'redes', title: 'Redes Sociales', icon: 'tabler-share' },
]

const form = ref({
  applicationName: 'IOT CLOUD',
  timezone: 'Atlantic/Canary',
  siteDescription: '',
  keywords: '',
  copyright: '',
  logo: 'sin-imagen.png',
  favicon: 'sin-imagen.png',
  contactAddress: '',
  contactEmail: '',
  phone: '',
  facebookUrl: '',
  twitterUrl: '',
  youtubeUrl: '',
})

const timezoneOptions = [
  'Atlantic/Canary',
  'Europe/Madrid',
  'UTC',
  'America/Guayaquil',
  'America/La_Paz',
  'America/Bogota',
  'America/Mexico_City',
  'America/Argentina/Buenos_Aires',
]

// Reglas espejo del DTO del backend (general-settings.dto.ts).
const IMAGE_FILE = /^\w[\w.-]*\.(png|jpe?g|webp|svg|gif|ico)$/i
const E164 = /^\+[1-9]\d{6,14}$/

const requiredRule = (label: string) => (v: string) => !!v?.trim() || `${label} es obligatorio.`

const maxLengthRule = (max: number) => (v: string) =>
  !v || v.length <= max || `No puede superar ${max} caracteres.`

const applicationNameRules = [
  requiredRule('El nombre de la aplicación'),
  (v: string) => !v || v.trim().length >= 2 || 'Debe tener al menos 2 caracteres.',
  maxLengthRule(50),
]

const timezoneRules = [requiredRule('La zona horaria')]

const imageFileRules = (label: string) => [
  requiredRule(label),
  maxLengthRule(100),
  (v: string) => !v || IMAGE_FILE.test(v.trim()) || 'Debe ser un nombre de archivo de imagen (png, jpg, webp, svg, gif o ico), sin rutas.',
]

const httpsUrlRules = (label: string) => [
  maxLengthRule(100),
  (v: string) => {
    const trimmed = v?.trim()
    if (!trimmed)
      return true

    return /^https:\/\/.+\..+/.test(trimmed) || `${label} debe empezar por https://.`
  },
]

const emailRules = [
  maxLengthRule(100),
  (v: string) => {
    const trimmed = v?.trim()
    if (!trimmed)
      return true

    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed) || 'El correo de contacto no es válido.'
  },
]

const phoneRules = [
  (v: string) => {
    const trimmed = v?.trim()
    if (!trimmed)
      return true

    return E164.test(trimmed) || 'Formato internacional E.164, por ejemplo +34600111222.'
  },
]

const applySettingsToForm = (settings: GeneralSettingsApp) => {
  settingId.value = settings.id

  form.value = {
    applicationName: settings.applicationName || 'IOT CLOUD',
    timezone: settings.timezone || 'Atlantic/Canary',
    siteDescription: settings.siteDescription ?? '',
    keywords: settings.keywords ?? '',
    copyright: settings.copyright ?? '',
    logo: settings.logo || 'sin-imagen.png',
    favicon: settings.favicon || 'sin-imagen.png',
    contactAddress: settings.contactAddress ?? '',
    contactEmail: settings.contactEmail ?? '',
    phone: settings.phone ?? '',
    facebookUrl: settings.facebookUrl ?? '',
    twitterUrl: settings.twitterUrl ?? '',
    youtubeUrl: settings.youtubeUrl ?? '',
  }
}

const loadSettings = async () => {
  isLoading.value = true
  errorMessage.value = ''
  infoMessage.value = ''

  try {
    const response = await generalSettingsService.get()
    if (response.settings)
      applySettingsToForm(response.settings)
    else
      infoMessage.value = 'Todavía no hay ajustes generales guardados. Completa los campos y guárdalos.'
  }
  catch (err) {
    errorMessage.value = extractApiErrorMessage(err, 'No se pudieron cargar los ajustes generales.')
  }
  finally {
    isLoading.value = false
  }
}

/**
 * Los campos NOT NULL se envían siempre (recortados). Los nullable se envían
 * también siempre: una cadena vacía es la señal de «borrar» (EmptyToNull la
 * convierte en null en el backend), así el usuario puede vaciar campos.
 */
const buildPayload = (): GeneralSettingsAppPayload => ({
  applicationName: form.value.applicationName.trim(),
  timezone: form.value.timezone.trim(),
  logo: form.value.logo.trim(),
  favicon: form.value.favicon.trim(),
  siteDescription: form.value.siteDescription.trim(),
  keywords: form.value.keywords.trim(),
  copyright: form.value.copyright.trim(),
  contactAddress: form.value.contactAddress.trim(),
  contactEmail: form.value.contactEmail.trim(),
  phone: form.value.phone.trim(),
  facebookUrl: form.value.facebookUrl.trim(),
  twitterUrl: form.value.twitterUrl.trim(),
  youtubeUrl: form.value.youtubeUrl.trim(),
})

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
      ? await generalSettingsService.update(settingId.value, payload)
      : await generalSettingsService.create(payload)

    applySettingsToForm(response.settings)
    infoMessage.value = ''
    successMessage.value = response.message || 'Ajustes guardados correctamente.'
  }
  catch (err) {
    errorMessage.value = extractApiErrorMessage(err, 'No se pudieron guardar los ajustes generales.')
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
          Ajustes Generales
        </h4>
        <p class="text-body-1 mb-0">
          Marca, apariencia, contacto y redes sociales de la aplicación (solo ROOT).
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
      <VCard>
        <VTabs
          v-model="activeTab"
          grow
        >
          <VTab
            v-for="tab in tabs"
            :key="tab.value"
            :value="tab.value"
          >
            <VIcon
              start
              :icon="tab.icon"
            />
            {{ tab.title }}
          </VTab>
        </VTabs>

        <VDivider />

        <VCardText>
          <VWindow v-model="activeTab">
            <!-- Aplicación -->
            <VWindowItem value="aplicacion">
              <VRow>
                <VCol
                  cols="12"
                  md="6"
                >
                  <AppTextField
                    v-model="form.applicationName"
                    label="Nombre de la aplicación"
                    placeholder="IOT CLOUD"
                    counter
                    maxlength="50"
                    :rules="applicationNameRules"
                    :disabled="isSaving"
                  />
                </VCol>

                <VCol
                  cols="12"
                  md="6"
                >
                  <AppCombobox
                    v-model="form.timezone"
                    label="Zona horaria (IANA)"
                    :items="timezoneOptions"
                    placeholder="Atlantic/Canary"
                    :rules="timezoneRules"
                    :disabled="isSaving"
                  />
                </VCol>

                <VCol cols="12">
                  <AppTextarea
                    v-model="form.siteDescription"
                    label="Descripción del sitio (meta description)"
                    placeholder="Plataforma de monitorización y control de dispositivos IOT..."
                    rows="2"
                    auto-grow
                    counter
                    maxlength="255"
                    :rules="[maxLengthRule(255)]"
                    :disabled="isSaving"
                  />
                </VCol>

                <VCol cols="12">
                  <AppTextField
                    v-model="form.keywords"
                    label="Palabras clave (separadas por comas)"
                    placeholder="iot, domótica, sensores"
                    counter
                    maxlength="255"
                    :rules="[maxLengthRule(255)]"
                    :disabled="isSaving"
                  />
                </VCol>

                <VCol
                  cols="12"
                  md="6"
                >
                  <AppTextField
                    v-model="form.copyright"
                    label="Copyright"
                    placeholder="© 2026 Gamma Automations"
                    counter
                    maxlength="100"
                    :rules="[maxLengthRule(100)]"
                    :disabled="isSaving"
                  />
                </VCol>
              </VRow>
            </VWindowItem>

            <!-- Apariencia -->
            <VWindowItem value="apariencia">
              <VRow>
                <VCol
                  cols="12"
                  md="6"
                >
                  <AppTextField
                    v-model="form.logo"
                    label="Logotipo (nombre de archivo)"
                    placeholder="logo.png"
                    :rules="imageFileRules('El logotipo')"
                    :disabled="isSaving"
                    hint="Solo el nombre del archivo, sin rutas (png, jpg, webp, svg, gif o ico)."
                    persistent-hint
                  />
                </VCol>

                <VCol
                  cols="12"
                  md="6"
                >
                  <AppTextField
                    v-model="form.favicon"
                    label="Favicon (nombre de archivo)"
                    placeholder="favicon.ico"
                    :rules="imageFileRules('El favicon')"
                    :disabled="isSaving"
                    hint="Solo el nombre del archivo, sin rutas (png, jpg, webp, svg, gif o ico)."
                    persistent-hint
                  />
                </VCol>
              </VRow>
            </VWindowItem>

            <!-- Contacto -->
            <VWindowItem value="contacto">
              <VRow>
                <VCol cols="12">
                  <AppTextField
                    v-model="form.contactAddress"
                    label="Dirección postal"
                    placeholder="Calle Mayor 1, Las Palmas"
                    counter
                    maxlength="150"
                    :rules="[maxLengthRule(150)]"
                    :disabled="isSaving"
                  />
                </VCol>

                <VCol
                  cols="12"
                  md="6"
                >
                  <AppTextField
                    v-model="form.contactEmail"
                    label="Correo de contacto"
                    placeholder="contacto@midominio.com"
                    :rules="emailRules"
                    :disabled="isSaving"
                  />
                </VCol>

                <VCol
                  cols="12"
                  md="6"
                >
                  <AppTextField
                    v-model="form.phone"
                    label="Teléfono (E.164)"
                    placeholder="+34600111222"
                    :rules="phoneRules"
                    :disabled="isSaving"
                    hint="Formato internacional: «+» seguido de 7 a 15 dígitos."
                    persistent-hint
                  />
                </VCol>
              </VRow>
            </VWindowItem>

            <!-- Redes Sociales -->
            <VWindowItem value="redes">
              <VRow>
                <VCol
                  cols="12"
                  md="6"
                >
                  <AppTextField
                    v-model="form.facebookUrl"
                    label="Facebook"
                    placeholder="https://facebook.com/miempresa"
                    prepend-inner-icon="tabler-brand-facebook"
                    :rules="httpsUrlRules('La URL de Facebook')"
                    :disabled="isSaving"
                  />
                </VCol>

                <VCol
                  cols="12"
                  md="6"
                >
                  <AppTextField
                    v-model="form.twitterUrl"
                    label="X (Twitter)"
                    placeholder="https://x.com/miempresa"
                    prepend-inner-icon="tabler-brand-x"
                    :rules="httpsUrlRules('La URL de X (Twitter)')"
                    :disabled="isSaving"
                  />
                </VCol>

                <VCol
                  cols="12"
                  md="6"
                >
                  <AppTextField
                    v-model="form.youtubeUrl"
                    label="YouTube"
                    placeholder="https://youtube.com/@miempresa"
                    prepend-inner-icon="tabler-brand-youtube"
                    :rules="httpsUrlRules('La URL de YouTube')"
                    :disabled="isSaving"
                  />
                </VCol>

                <VCol cols="12">
                  <VAlert
                    type="info"
                    variant="tonal"
                    density="compact"
                  >
                    Solo se admiten URLs que empiecen por https://. Deja el campo vacío para quitar la red social.
                  </VAlert>
                </VCol>
              </VRow>
            </VWindowItem>
          </VWindow>
        </VCardText>
      </VCard>

      <div class="d-flex justify-end mt-6">
        <VBtn
          type="submit"
          size="large"
          prepend-icon="tabler-device-floppy"
          :loading="isSaving"
          :disabled="isSaving"
        >
          {{ settingId ? 'Actualizar ajustes' : 'Guardar ajustes iniciales' }}
        </VBtn>
      </div>
    </VForm>
  </div>
</template>
