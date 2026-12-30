<script setup lang="ts">
import { extractApiErrorMessage } from '@/services/api'
import { devicesService } from '@/services/devices.service'
import { usersService } from '@/services/users.service'
import { useAuthStore } from '@/stores/auth.store'
import type {
  DeviceItem,
  DevicePushTarget,
  DeviceSettingsRecord,
  DeviceType,
} from '@/types/devices'
import type { UserItem } from '@/types/users'

const authStore = useAuthStore()
const isRoot = computed(() => authStore.isRoot)

// ──────────────────────────────────────────────
//  Estado de listado
// ──────────────────────────────────────────────
const devices = ref<DeviceItem[]>([])
const isLoading = ref(true)
const errorMessage = ref('')
const successMessage = ref('')
const search = ref('')
const typeFilter = ref<DeviceType | ''>('')
const userFilter = ref<string | null>('')
const users = ref<UserItem[]>([])
const usersLoading = ref(false)

const userFilterItems = computed(() => [
  { title: 'Todos los usuarios', value: '' },
  ...users.value.map(u => ({
    title: u.userFullName ? `${u.username} (${u.userFullName})` : u.username,
    value: u.id,
  })),
])

const headers = computed(() => [
  { title: 'Dispositivo', key: 'deviceName', sortable: true },
  { title: 'Serial', key: 'deviceSerial', sortable: true },
  ...(isRoot.value ? [{ title: 'Propietario', key: 'createUserId', sortable: false }] : []),
  { title: 'Tipo', key: 'deviceType', sortable: true },
  { title: 'Estado', key: 'deviceOnline', sortable: true },
  { title: 'Bridge EMQX', key: 'bridgeRuleEnabled', sortable: false },
  { title: 'Última conexión', key: 'deviceLastseen', sortable: true },
  { title: 'Acciones', key: 'actions', sortable: false, align: 'end' as const },
])

const totalCount = computed(() => devices.value.length)
const onlineCount = computed(() => devices.value.filter(d => d.deviceOnline).length)
const offlineCount = computed(() => devices.value.filter(d => !d.deviceOnline).length)

async function fetchUsersForFilter() {
  if (!isRoot.value)
    return
  usersLoading.value = true
  try {
    const res = await usersService.getAll()

    users.value = res.users ?? []
  }
  catch {
    users.value = []
  }
  finally {
    usersLoading.value = false
  }
}

async function fetchDevices() {
  isLoading.value = true
  errorMessage.value = ''
  try {
    const res = await devicesService.getAll({
      type: typeFilter.value,
      search: search.value,
      userId: isRoot.value && userFilter.value ? userFilter.value : undefined,
    })

    devices.value = res.devices ?? []
  }
  catch (err) {
    errorMessage.value = extractApiErrorMessage(err, 'No se pudo cargar la lista de dispositivos.')
  }
  finally {
    isLoading.value = false
  }
}

onMounted(() => {
  fetchUsersForFilter()
  fetchDevices()
})

watch([typeFilter, userFilter], () => {
  fetchDevices()
})

// ──────────────────────────────────────────────
//  Crear / Editar Dispositivo
// ──────────────────────────────────────────────
const formDialog = ref(false)
const formSaving = ref(false)
const editingId = ref<string | null>(null)
const form = reactive({
  deviceName: '',
  deviceSerial: '',
  deviceType: 'ESP32' as DeviceType,
  deviceDescription: '',
  deviceStatus: true,
})

function openCreate() {
  if (isRoot.value)
    return
  editingId.value = null
  form.deviceName = ''
  form.deviceSerial = ''
  form.deviceType = 'ESP32'
  form.deviceDescription = ''
  form.deviceStatus = true
  formDialog.value = true
}

function openEdit(device: DeviceItem) {
  if (isRoot.value)
    return
  editingId.value = device.id
  form.deviceName = device.deviceName
  form.deviceSerial = device.deviceSerial
  form.deviceType = device.deviceType
  form.deviceDescription = device.deviceDescription ?? ''
  form.deviceStatus = device.deviceStatus
  formDialog.value = true
}

async function saveDevice() {
  if (isRoot.value)
    return
  if (!form.deviceName.trim() || !form.deviceSerial.trim())
    return
  formSaving.value = true
  errorMessage.value = ''
  successMessage.value = ''

  try {
    if (editingId.value) {
      await devicesService.update(editingId.value, {
        deviceName: form.deviceName.trim(),
        deviceType: form.deviceType,
        deviceDescription: form.deviceDescription.trim() || undefined,
        deviceStatus: form.deviceStatus,
      })
      successMessage.value = `Dispositivo "${form.deviceName.trim()}" actualizado.`
    }
    else {
      await devicesService.create({
        deviceName: form.deviceName.trim(),
        deviceSerial: form.deviceSerial.trim(),
        deviceType: form.deviceType,
        deviceDescription: form.deviceDescription.trim() || undefined,
      })
      successMessage.value = `Dispositivo "${form.deviceName.trim()}" registrado y provisionado en EMQX.`
    }

    formDialog.value = false
    await fetchDevices()
  }
  catch (err) {
    errorMessage.value = extractApiErrorMessage(err, 'No se pudo guardar el dispositivo.')
  }
  finally {
    formSaving.value = false
  }
}

// ──────────────────────────────────────────────
//  Eliminar Dispositivo
// ──────────────────────────────────────────────
const deleteDialog = ref(false)
const deleteLoading = ref(false)
const deleteTarget = ref<DeviceItem | null>(null)

function openDelete(device: DeviceItem) {
  deleteTarget.value = device
  deleteDialog.value = true
}

async function confirmDelete() {
  if (!deleteTarget.value)
    return
  deleteLoading.value = true
  errorMessage.value = ''
  successMessage.value = ''

  try {
    await devicesService.remove(deleteTarget.value.id)
    successMessage.value = `Dispositivo "${deleteTarget.value.deviceName}" eliminado.`
    deleteDialog.value = false
    await fetchDevices()
  }
  catch (err) {
    errorMessage.value = extractApiErrorMessage(err, 'No se pudo eliminar el dispositivo.')
  }
  finally {
    deleteLoading.value = false
  }
}

// ──────────────────────────────────────────────
//  Banear / Desbanear Dispositivo (ROOT)
// ──────────────────────────────────────────────
const banDialog = ref(false)
const banLoading = ref(false)
const banTarget = ref<DeviceItem | null>(null)

function openBan(device: DeviceItem) {
  banTarget.value = device
  banDialog.value = true
}

async function confirmBan() {
  if (!banTarget.value)
    return
  banLoading.value = true
  errorMessage.value = ''
  successMessage.value = ''

  const nextStatus = !banTarget.value.deviceStatus

  try {
    await devicesService.update(banTarget.value.id, { deviceStatus: nextStatus })
    successMessage.value = nextStatus
      ? `Dispositivo "${banTarget.value.deviceName}" desbaneado.`
      : `Dispositivo "${banTarget.value.deviceName}" baneado.`
    banDialog.value = false
    await fetchDevices()
  }
  catch (err) {
    errorMessage.value = extractApiErrorMessage(err, 'No se pudo actualizar el estado de baneo del dispositivo.')
  }
  finally {
    banLoading.value = false
  }
}

// ──────────────────────────────────────────────
//  Cloud Sync (Device Settings)
// ──────────────────────────────────────────────
const syncDialog = ref(false)
const syncLoading = ref(false)
const syncSaving = ref(false)
const syncCommandLoading = ref(false)
const syncDevice = ref<DeviceItem | null>(null)
const syncRecord = ref<DeviceSettingsRecord | null>(null)
const syncTab = ref<'wifi' | 'mqtt' | 'time' | 'raw'>('wifi')
const syncFeedback = ref('')
const syncError = ref('')

const platformJsonText = ref('{}')
const wifiForm = reactive({
  wifi_ssid: '',
  wifi_password: '',
  wifi_ip_static: false,
  wifi_local_ip: '',
  wifi_gateway: '',
  wifi_subnet: '',
})
const mqttForm = reactive({
  mqtt_server: '',
  mqtt_port: 1883,
  mqtt_user: '',
  mqtt_password: '',
  mqtt_time_send: 30,
})
const timeForm = reactive({
  time_server: 'pool.ntp.org',
  time_offset: -14400,
  time_daylight: 0,
})

function hydrateFormsFromPlatform(platformData: Record<string, any> | null) {
  const data = platformData ?? {}
  const wifi = data.wifi ?? {}
  const mqtt = data.mqtt ?? {}
  const time = data.time ?? {}

  wifiForm.wifi_ssid = wifi.wifi_ssid ?? ''
  wifiForm.wifi_password = wifi.wifi_password ?? ''
  wifiForm.wifi_ip_static = Boolean(wifi.wifi_ip_static)
  wifiForm.wifi_local_ip = wifi.wifi_local_ip ?? ''
  wifiForm.wifi_gateway = wifi.wifi_gateway ?? ''
  wifiForm.wifi_subnet = wifi.wifi_subnet ?? ''

  mqttForm.mqtt_server = mqtt.mqtt_server ?? ''
  mqttForm.mqtt_port = Number(mqtt.mqtt_port ?? 1883)
  mqttForm.mqtt_user = mqtt.mqtt_user ?? ''
  mqttForm.mqtt_password = mqtt.mqtt_password ?? ''
  mqttForm.mqtt_time_send = Number(mqtt.mqtt_time_send ?? 30)

  timeForm.time_server = time.time_server ?? 'pool.ntp.org'
  timeForm.time_offset = Number(time.time_offset ?? -14400)
  timeForm.time_daylight = Number(time.time_daylight ?? 0)

  platformJsonText.value = JSON.stringify(data, null, 2)
}

async function openCloudSync(device: DeviceItem) {
  if (isRoot.value)
    return
  syncDevice.value = device
  syncRecord.value = null
  syncFeedback.value = ''
  syncError.value = ''
  syncTab.value = 'wifi'
  syncDialog.value = true
  syncLoading.value = true

  try {
    const res = await devicesService.getSettings(device.id)

    syncRecord.value = res.settings
    hydrateFormsFromPlatform(res.settings?.platformData ?? res.settings?.deviceData ?? {})
  }
  catch (err) {
    syncError.value = extractApiErrorMessage(err, 'No se pudo cargar la configuración Cloud Sync.')
  }
  finally {
    syncLoading.value = false
  }
}

function buildPlatformPayload(): Record<string, any> {
  if (syncTab.value === 'raw') {
    return JSON.parse(platformJsonText.value)
  }

  const base = { ...(syncRecord.value?.platformData ?? {}) }
  return {
    ...base,
    wifi: {
      ...(base.wifi ?? {}),
      wifi_ssid: wifiForm.wifi_ssid,
      wifi_password: wifiForm.wifi_password,
      wifi_ip_static: wifiForm.wifi_ip_static,
      wifi_local_ip: wifiForm.wifi_local_ip,
      wifi_gateway: wifiForm.wifi_gateway,
      wifi_subnet: wifiForm.wifi_subnet,
    },
    mqtt: {
      ...(base.mqtt ?? {}),
      mqtt_server: mqttForm.mqtt_server,
      mqtt_port: Number(mqttForm.mqtt_port),
      mqtt_user: mqttForm.mqtt_user,
      mqtt_password: mqttForm.mqtt_password,
      mqtt_time_send: Number(mqttForm.mqtt_time_send),
    },
    time: {
      ...(base.time ?? {}),
      time_server: timeForm.time_server,
      time_offset: Number(timeForm.time_offset),
      time_daylight: Number(timeForm.time_daylight),
    },
  }
}

async function savePlatformSettings() {
  if (!syncDevice.value)
    return
  syncSaving.value = true
  syncFeedback.value = ''
  syncError.value = ''

  try {
    const payload = buildPlatformPayload()
    const res = await devicesService.updatePlatformSettings(syncDevice.value.id, payload)

    syncRecord.value = res.settings
    hydrateFormsFromPlatform(res.settings?.platformData ?? payload)
    syncFeedback.value = 'Configuración guardada en Cloud.'
  }
  catch (err) {
    syncError.value = extractApiErrorMessage(err, 'No se pudo guardar la configuración (verifica el JSON si estás en modo avanzado).')
  }
  finally {
    syncSaving.value = false
  }
}

async function pushSection(target: DevicePushTarget) {
  if (!syncDevice.value)
    return
  syncCommandLoading.value = true
  syncFeedback.value = ''
  syncError.value = ''

  try {
    const res = await devicesService.pushSettings(syncDevice.value.id, target)

    syncFeedback.value = res.message
  }
  catch (err) {
    syncError.value = extractApiErrorMessage(err, `Error al enviar sección ${target} al dispositivo.`)
  }
  finally {
    syncCommandLoading.value = false
  }
}

async function pullFromDevice() {
  if (!syncDevice.value)
    return
  syncCommandLoading.value = true
  syncFeedback.value = ''
  syncError.value = ''

  try {
    const res = await devicesService.pullSettings(syncDevice.value.id)

    syncFeedback.value = `${res.message}. Recarga en unos segundos para ver el reporte.`
  }
  catch (err) {
    syncError.value = extractApiErrorMessage(err, 'Error al solicitar configuración al dispositivo.')
  }
  finally {
    syncCommandLoading.value = false
  }
}

async function sendRemoteAction(action: 'restart' | 'restore') {
  if (!syncDevice.value)
    return
  syncCommandLoading.value = true
  syncFeedback.value = ''
  syncError.value = ''

  try {
    const res = action === 'restart'
      ? await devicesService.restartDevice(syncDevice.value.id)
      : await devicesService.restoreDevice(syncDevice.value.id)

    syncFeedback.value = res.message
  }
  catch (err) {
    syncError.value = extractApiErrorMessage(err, `No se pudo ejecutar ${action}.`)
  }
  finally {
    syncCommandLoading.value = false
  }
}

// ──────────────────────────────────────────────
//  Helpers
// ──────────────────────────────────────────────
function formatDate(iso?: string | null): string {
  if (!iso)
    return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime()))
    return iso
  return d.toLocaleString('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}
</script>

<template>
  <div class="d-flex flex-column gap-6">
    <!-- Resumen -->
    <VRow>
      <VCol
        cols="12"
        sm="4"
      >
        <VCard>
          <VCardText class="d-flex justify-space-between align-center">
            <div>
              <div class="text-body-2 text-disabled">
                Total dispositivos
              </div>
              <div class="text-h4 font-weight-bold mt-1">
                {{ totalCount }}
              </div>
            </div>
            <VAvatar
              color="primary"
              variant="tonal"
              rounded
              size="42"
            >
              <VIcon icon="tabler-cpu" />
            </VAvatar>
          </VCardText>
        </VCard>
      </VCol>

      <VCol
        cols="12"
        sm="4"
      >
        <VCard>
          <VCardText class="d-flex justify-space-between align-center">
            <div>
              <div class="text-body-2 text-disabled">
                En línea
              </div>
              <div class="text-h4 font-weight-bold mt-1 text-success">
                {{ onlineCount }}
              </div>
            </div>
            <VAvatar
              color="success"
              variant="tonal"
              rounded
              size="42"
            >
              <VIcon icon="tabler-wifi" />
            </VAvatar>
          </VCardText>
        </VCard>
      </VCol>

      <VCol
        cols="12"
        sm="4"
      >
        <VCard>
          <VCardText class="d-flex justify-space-between align-center">
            <div>
              <div class="text-body-2 text-disabled">
                Desconectados
              </div>
              <div class="text-h4 font-weight-bold mt-1 text-secondary">
                {{ offlineCount }}
              </div>
            </div>
            <VAvatar
              color="secondary"
              variant="tonal"
              rounded
              size="42"
            >
              <VIcon icon="tabler-wifi-off" />
            </VAvatar>
          </VCardText>
        </VCard>
      </VCol>
    </VRow>

    <!-- Tabla principal -->
    <VCard>
      <VCardItem>
        <template #prepend>
          <VIcon
            icon="tabler-cpu"
            size="32"
            color="primary"
          />
        </template>

        <VCardTitle>Dispositivos IoT</VCardTitle>
        <VCardSubtitle>
          {{ isRoot ? 'Vista global de todos los dispositivos registrados en la plataforma' : 'Gestión de tus equipos ESP32 / Arduino y sincronización Cloud' }}
        </VCardSubtitle>

        <template #append>
          <div class="d-flex align-center gap-3">
            <VBtn
              variant="tonal"
              size="small"
              prepend-icon="tabler-refresh"
              :loading="isLoading"
              @click="fetchDevices"
            >
              Actualizar
            </VBtn>
            <VBtn
              v-if="!isRoot"
              color="primary"
              size="small"
              prepend-icon="tabler-plus"
              @click="openCreate"
            >
              Nuevo dispositivo
            </VBtn>
          </div>
        </template>
      </VCardItem>

      <VDivider />

      <VCardText v-if="errorMessage">
        <VAlert
          type="error"
          variant="tonal"
          closable
          @click:close="errorMessage = ''"
        >
          {{ errorMessage }}
        </VAlert>
      </VCardText>

      <VCardText v-if="successMessage">
        <VAlert
          type="success"
          variant="tonal"
          closable
          @click:close="successMessage = ''"
        >
          {{ successMessage }}
        </VAlert>
      </VCardText>

      <VCardText class="d-flex flex-wrap justify-space-between gap-4 pb-0">
        <div class="d-flex flex-wrap gap-4">
          <div style="min-inline-size: 180px;">
            <VSelect
              v-model="typeFilter"
              density="compact"
              variant="outlined"
              hide-details
              label="Tipo"
              :items="[
                { title: 'Todos', value: '' },
                { title: 'ESP32', value: 'ESP32' },
                { title: 'ARDUINO', value: 'ARDUINO' },
              ]"
            />
          </div>
          <div
            v-if="isRoot"
            style="min-inline-size: 240px;"
          >
            <VAutocomplete
              v-model="userFilter"
              density="compact"
              variant="outlined"
              hide-details
              clearable
              label="Usuario"
              placeholder="Todos los usuarios"
              :items="userFilterItems"
              :loading="usersLoading"
              @click:clear="userFilter = ''"
            />
          </div>
        </div>
        <div style="max-inline-size: 300px; inline-size: 100%;">
          <VTextField
            v-model="search"
            density="compact"
            variant="outlined"
            placeholder="Buscar por nombre o serial…"
            prepend-inner-icon="tabler-search"
            clearable
            hide-details
            @keyup.enter="fetchDevices"
          />
        </div>
      </VCardText>

      <VDataTable
        :headers="headers"
        :items="devices"
        :search="search"
        :loading="isLoading"
        items-per-page-text="Filas por página"
        :no-data-text="isLoading ? 'Cargando…' : (isRoot ? 'No hay dispositivos registrados en la plataforma.' : 'No tienes dispositivos registrados.')"
        hover
      >
        <template #item.deviceName="{ item }">
          <div>
            <div class="d-flex align-center gap-2">
              <span class="font-weight-medium text-high-emphasis">
                {{ item.deviceName }}
              </span>
              <VChip
                v-if="!item.deviceStatus"
                size="x-small"
                variant="tonal"
                color="error"
              >
                Baneado
              </VChip>
            </div>
            <div
              v-if="item.deviceDescription"
              class="text-caption text-disabled"
            >
              {{ item.deviceDescription }}
            </div>
          </div>
        </template>

        <template #item.deviceSerial="{ item }">
          <code>{{ item.deviceSerial }}</code>
        </template>

        <template
          v-if="isRoot"
          #item.createUserId="{ item }"
        >
          <div>
            <div class="font-weight-medium text-high-emphasis">
              {{ item.createUserId?.username || '—' }}
            </div>
            <div
              v-if="item.createUserId?.userFullName || item.createUserId?.userEmail"
              class="text-caption text-disabled"
            >
              {{ item.createUserId?.userFullName || item.createUserId?.userEmail }}
            </div>
          </div>
        </template>

        <template #item.deviceType="{ item }">
          <VChip
            size="x-small"
            variant="tonal"
            color="info"
          >
            {{ item.deviceType }}
          </VChip>
        </template>

        <template #item.deviceOnline="{ item }">
          <VChip
            size="x-small"
            variant="tonal"
            :color="item.deviceOnline ? 'success' : 'secondary'"
          >
            {{ item.deviceOnline ? 'Online' : 'Offline' }}
          </VChip>
        </template>

        <template #item.bridgeRuleEnabled="{ item }">
          <VChip
            size="x-small"
            variant="tonal"
            :color="item.bridgeRuleEnabled ? 'primary' : 'warning'"
          >
            {{ item.bridgeRuleEnabled ? 'Activo' : 'Inactivo' }}
          </VChip>
        </template>

        <template #item.deviceLastseen="{ item }">
          {{ formatDate(item.deviceLastseen) }}
        </template>

        <template #item.actions="{ item }">
          <div class="d-flex justify-end gap-1">
            <template v-if="!isRoot">
              <VBtn
                icon
                variant="text"
                size="small"
                color="primary"
                title="Cloud Sync y control remoto"
                @click="openCloudSync(item)"
              >
                <VIcon icon="tabler-cloud-cog" />
              </VBtn>
              <VBtn
                icon
                variant="text"
                size="small"
                color="info"
                title="Editar"
                @click="openEdit(item)"
              >
                <VIcon icon="tabler-edit" />
              </VBtn>
            </template>
            <VBtn
              v-else
              icon
              variant="text"
              size="small"
              :color="item.deviceStatus ? 'warning' : 'success'"
              :title="item.deviceStatus ? 'Banear dispositivo' : 'Desbanear dispositivo'"
              @click="openBan(item)"
            >
              <VIcon :icon="item.deviceStatus ? 'tabler-ban' : 'tabler-circle-check'" />
            </VBtn>
            <VBtn
              icon
              variant="text"
              size="small"
              color="error"
              title="Eliminar"
              @click="openDelete(item)"
            >
              <VIcon icon="tabler-trash" />
            </VBtn>
          </div>
        </template>
      </VDataTable>
    </VCard>

    <!-- Modal Crear / Editar -->
    <VDialog
      v-model="formDialog"
      max-width="520"
    >
      <VCard>
        <VCardTitle>{{ editingId ? 'Editar dispositivo' : 'Registrar nuevo dispositivo' }}</VCardTitle>
        <VDivider />
        <VCardText class="d-flex flex-column gap-4">
          <VTextField
            v-model="form.deviceName"
            label="Nombre del dispositivo *"
            placeholder="Ej. Bomba Sector 1"
            maxlength="50"
          />
          <VTextField
            v-model="form.deviceSerial"
            label="Serial / MAC *"
            placeholder="Ej. ESP32DC15B80C703E"
            :disabled="Boolean(editingId)"
            maxlength="50"
          />
          <VSelect
            v-model="form.deviceType"
            label="Tipo de hardware"
            :items="['ESP32', 'ARDUINO']"
          />
          <VTextarea
            v-model="form.deviceDescription"
            label="Descripción (opcional)"
            rows="2"
            maxlength="255"
          />
          <VSwitch
            v-if="editingId"
            v-model="form.deviceStatus"
            label="Dispositivo habilitado en el sistema"
            color="primary"
          />
        </VCardText>
        <VCardActions class="justify-end">
          <VBtn
            variant="text"
            @click="formDialog = false"
          >
            Cancelar
          </VBtn>
          <VBtn
            color="primary"
            :loading="formSaving"
            @click="saveDevice"
          >
            {{ editingId ? 'Guardar cambios' : 'Registrar' }}
          </VBtn>
        </VCardActions>
      </VCard>
    </VDialog>

    <!-- Modal Eliminar -->
    <VDialog
      v-model="deleteDialog"
      max-width="460"
    >
      <VCard>
        <VCardTitle>Eliminar dispositivo</VCardTitle>
        <VCardText>
          ¿Seguro que deseas eliminar <strong>{{ deleteTarget?.deviceName }}</strong>
          (<code>{{ deleteTarget?.deviceSerial }}</code>)? Se limpiará también su historial de telemetría,
          tareas programadas y bridge en EMQX.
        </VCardText>
        <VCardActions class="justify-end">
          <VBtn
            variant="text"
            @click="deleteDialog = false"
          >
            Cancelar
          </VBtn>
          <VBtn
            color="error"
            :loading="deleteLoading"
            @click="confirmDelete"
          >
            Eliminar
          </VBtn>
        </VCardActions>
      </VCard>
    </VDialog>

    <!-- Modal Banear / Desbanear -->
    <VDialog
      v-model="banDialog"
      max-width="460"
    >
      <VCard>
        <VCardTitle>
          {{ banTarget?.deviceStatus ? 'Banear dispositivo' : 'Desbanear dispositivo' }}
        </VCardTitle>
        <VCardText>
          <template v-if="banTarget?.deviceStatus">
            ¿Seguro que deseas banear <strong>{{ banTarget?.deviceName }}</strong>
            (<code>{{ banTarget?.deviceSerial }}</code>)? El dispositivo quedará deshabilitado y bloqueado en EMQX.
          </template>
          <template v-else>
            ¿Seguro que deseas desbanear <strong>{{ banTarget?.deviceName }}</strong>
            (<code>{{ banTarget?.deviceSerial }}</code>)? El dispositivo volverá a estar habilitado en EMQX.
          </template>
        </VCardText>
        <VCardActions class="justify-end">
          <VBtn
            variant="text"
            @click="banDialog = false"
          >
            Cancelar
          </VBtn>
          <VBtn
            :color="banTarget?.deviceStatus ? 'warning' : 'success'"
            :loading="banLoading"
            @click="confirmBan"
          >
            {{ banTarget?.deviceStatus ? 'Banear' : 'Desbanear' }}
          </VBtn>
        </VCardActions>
      </VCard>
    </VDialog>

    <!-- Modal Cloud Sync -->
    <VDialog
      v-model="syncDialog"
      max-width="760"
    >
      <VCard>
        <VCardItem>
          <VCardTitle>Cloud Sync — {{ syncDevice?.deviceName }}</VCardTitle>
          <VCardSubtitle>Serial: {{ syncDevice?.deviceSerial }}</VCardSubtitle>
          <template #append>
            <VChip
              size="small"
              variant="tonal"
              :color="syncRecord?.isSynced ? 'success' : 'warning'"
            >
              {{ syncRecord?.isSynced ? 'Sincronizado' : 'Pendiente / Sin reporte' }}
            </VChip>
          </template>
        </VCardItem>

        <VDivider />

        <VCardText v-if="syncLoading">
          <VProgressLinear
            indeterminate
            color="primary"
          />
        </VCardText>

        <template v-else>
          <VCardText class="pb-0">
            <VAlert
              v-if="syncError"
              type="error"
              variant="tonal"
              closable
              class="mb-4"
              @click:close="syncError = ''"
            >
              {{ syncError }}
            </VAlert>
            <VAlert
              v-if="syncFeedback"
              type="success"
              variant="tonal"
              closable
              class="mb-4"
              @click:close="syncFeedback = ''"
            >
              {{ syncFeedback }}
            </VAlert>

            <div class="d-flex flex-wrap justify-space-between align-center gap-2 text-caption text-disabled mb-3">
              <span>Último reporte ESP32: {{ formatDate(syncRecord?.lastDeviceReport) }}</span>
              <span>Último push Cloud: {{ formatDate(syncRecord?.lastPlatformPush) }}</span>
              <VBtn
                size="x-small"
                variant="tonal"
                color="info"
                prepend-icon="tabler-cloud-download"
                :loading="syncCommandLoading"
                @click="pullFromDevice"
              >
                Solicitar reporte (Pull)
              </VBtn>
            </div>

            <VTabs v-model="syncTab">
              <VTab value="wifi">
                WiFi
              </VTab>
              <VTab value="mqtt">
                MQTT
              </VTab>
              <VTab value="time">
                Hora / NTP
              </VTab>
              <VTab value="raw">
                JSON
              </VTab>
            </VTabs>
          </VCardText>

          <VCardText>
            <VWindow v-model="syncTab">
              <VWindowItem value="wifi">
                <VRow>
                  <VCol
                    cols="12"
                    sm="6"
                  >
                    <VTextField
                      v-model="wifiForm.wifi_ssid"
                      label="SSID WiFi"
                    />
                  </VCol>
                  <VCol
                    cols="12"
                    sm="6"
                  >
                    <VTextField
                      v-model="wifiForm.wifi_password"
                      label="Contraseña WiFi"
                      type="password"
                    />
                  </VCol>
                  <VCol cols="12">
                    <VSwitch
                      v-model="wifiForm.wifi_ip_static"
                      label="Usar IP estática"
                      color="primary"
                    />
                  </VCol>
                  <template v-if="wifiForm.wifi_ip_static">
                    <VCol
                      cols="12"
                      sm="4"
                    >
                      <VTextField
                        v-model="wifiForm.wifi_local_ip"
                        label="IP Local"
                      />
                    </VCol>
                    <VCol
                      cols="12"
                      sm="4"
                    >
                      <VTextField
                        v-model="wifiForm.wifi_gateway"
                        label="Gateway"
                      />
                    </VCol>
                    <VCol
                      cols="12"
                      sm="4"
                    >
                      <VTextField
                        v-model="wifiForm.wifi_subnet"
                        label="Máscara de subred"
                      />
                    </VCol>
                  </template>
                </VRow>
              </VWindowItem>

              <VWindowItem value="mqtt">
                <VRow>
                  <VCol
                    cols="12"
                    sm="8"
                  >
                    <VTextField
                      v-model="mqttForm.mqtt_server"
                      label="Servidor MQTT"
                    />
                  </VCol>
                  <VCol
                    cols="12"
                    sm="4"
                  >
                    <VTextField
                      v-model.number="mqttForm.mqtt_port"
                      label="Puerto"
                      type="number"
                    />
                  </VCol>
                  <VCol
                    cols="12"
                    sm="4"
                  >
                    <VTextField
                      v-model="mqttForm.mqtt_user"
                      label="Usuario MQTT"
                    />
                  </VCol>
                  <VCol
                    cols="12"
                    sm="4"
                  >
                    <VTextField
                      v-model="mqttForm.mqtt_password"
                      label="Contraseña MQTT"
                      type="password"
                    />
                  </VCol>
                  <VCol
                    cols="12"
                    sm="4"
                  >
                    <VTextField
                      v-model.number="mqttForm.mqtt_time_send"
                      label="Intervalo envío (s)"
                      type="number"
                    />
                  </VCol>
                </VRow>
              </VWindowItem>

              <VWindowItem value="time">
                <VRow>
                  <VCol
                    cols="12"
                    sm="6"
                  >
                    <VTextField
                      v-model="timeForm.time_server"
                      label="Servidor NTP"
                    />
                  </VCol>
                  <VCol
                    cols="12"
                    sm="3"
                  >
                    <VTextField
                      v-model.number="timeForm.time_offset"
                      label="GMT Offset (s)"
                      type="number"
                    />
                  </VCol>
                  <VCol
                    cols="12"
                    sm="3"
                  >
                    <VTextField
                      v-model.number="timeForm.time_daylight"
                      label="Daylight (s)"
                      type="number"
                    />
                  </VCol>
                </VRow>
              </VWindowItem>

              <VWindowItem value="raw">
                <VTextarea
                  v-model="platformJsonText"
                  label="platformData (JSON)"
                  rows="10"
                  auto-grow
                />
              </VWindowItem>
            </VWindow>
          </VCardText>

          <VDivider />

          <VCardActions class="flex-wrap justify-space-between gap-2 pa-4">
            <div class="d-flex flex-wrap gap-2">
              <VBtn
                size="small"
                variant="tonal"
                color="warning"
                prepend-icon="tabler-refresh"
                :loading="syncCommandLoading"
                @click="sendRemoteAction('restart')"
              >
                Reiniciar ESP32
              </VBtn>
              <VBtn
                size="small"
                variant="tonal"
                color="error"
                prepend-icon="tabler-restore"
                :loading="syncCommandLoading"
                @click="sendRemoteAction('restore')"
              >
                Restaurar fábrica
              </VBtn>
            </div>

            <div class="d-flex flex-wrap gap-2">
              <VBtn
                size="small"
                variant="tonal"
                color="primary"
                :loading="syncSaving"
                @click="savePlatformSettings"
              >
                Guardar Cloud
              </VBtn>
              <VBtn
                v-if="syncTab === 'wifi' || syncTab === 'mqtt' || syncTab === 'time'"
                size="small"
                color="success"
                prepend-icon="tabler-send"
                :loading="syncCommandLoading"
                @click="pushSection(syncTab)"
              >
                Push {{ syncTab.toUpperCase() }}
              </VBtn>
              <VBtn
                size="small"
                variant="text"
                @click="syncDialog = false"
              >
                Cerrar
              </VBtn>
            </div>
          </VCardActions>
        </template>
      </VCard>
    </VDialog>
  </div>
</template>
