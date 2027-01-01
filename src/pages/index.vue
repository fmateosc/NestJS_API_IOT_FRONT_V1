<script setup lang="ts">
import { useTheme } from 'vuetify'
import { extractApiErrorMessage } from '@/services/api'
import { devicesService } from '@/services/devices.service'
import { messagesService } from '@/services/messages.service'
import type { DeviceItem } from '@/types/devices'
import type { MessageEntry } from '@/types/messages'

const vuetifyTheme = useTheme()

// ──────────────────────────────────────────────
//  Estado y filtros
// ──────────────────────────────────────────────
const devices = ref<DeviceItem[]>([])
const messages = ref<MessageEntry[]>([])
const selectedClientId = ref<string | null>(null)
const timeRange = ref<'1h' | '24h' | '7d' | 'all'>('24h')
const autoRefresh = ref(true)
const isLoading = ref(true)
const errorMessage = ref('')
const lastUpdatedAt = ref<Date | null>(null)

const REFRESH_MS = 15000
let refreshTimer: ReturnType<typeof setInterval> | null = null

const timeRangeOptions = [
  { title: 'Última hora', value: '1h' },
  { title: 'Últimas 24 horas', value: '24h' },
  { title: 'Últimos 7 días', value: '7d' },
  { title: 'Últimos 100 registros', value: 'all' },
]

const deviceOptions = computed(() => [
  { title: 'Todos los dispositivos', value: null },
  ...devices.value.map(d => ({
    title: `${d.deviceName} (${d.deviceSerial})`,
    value: d.deviceSerial,
  })),
])

// ──────────────────────────────────────────────
//  Helpers de extracción de payload ESP32 / MQTT
// ──────────────────────────────────────────────
interface TelemetryPoint {
  timestamp: number
  label: string
  clientid: string
  temperature: number | null
  pressure: number | null
  dimmer: number | null
  relay01: boolean | null
  relay02: boolean | null
  activeTime: string | null
  firmware: string | null
}

function toNumberOrNull(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val))
    return val
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val)

    return Number.isFinite(parsed) ? parsed : null
  }

  return null
}

function toBoolOrNull(val: unknown): boolean | null {
  if (typeof val === 'boolean')
    return val
  if (val === 1 || val === '1' || val === 'true')
    return true
  if (val === 0 || val === '0' || val === 'false')
    return false

  return null
}

function extractPoint(entry: MessageEntry): TelemetryPoint {
  const payload = entry.payload ?? {}
  const data = (payload.data && typeof payload.data === 'object') ? payload.data : payload
  const date = new Date(entry.createdAt)
  const label = Number.isNaN(date.getTime())
    ? entry.createdAt
    : date.toLocaleTimeString('es-ES', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })

  return {
    timestamp: Number.isNaN(date.getTime()) ? 0 : date.getTime(),
    label,
    clientid: entry.clientid,
    temperature: toNumberOrNull(data.device_temperatureC ?? data.temperature ?? data.temp),
    pressure: toNumberOrNull(data.device_pressure ?? data.pressure ?? data.humidity),
    dimmer: toNumberOrNull(data.device_dimmer ?? data.dimmer),
    relay01: toBoolOrNull(data.device_relay01 ?? data.relay01 ?? data.relay1),
    relay02: toBoolOrNull(data.device_relay02 ?? data.relay02 ?? data.relay2),
    activeTime: typeof data.device_activeTime === 'string' ? data.device_activeTime : null,
    firmware: typeof payload.device_firmware === 'string' ? payload.device_firmware : null,
  }
}

// ──────────────────────────────────────────────
//  Series ordenadas cronológicamente
// ──────────────────────────────────────────────
const telemetrySeries = computed<TelemetryPoint[]>(() => {
  return [...messages.value]
    .map(extractPoint)
    .sort((a, b) => a.timestamp - b.timestamp)
})

const latestPoint = computed<TelemetryPoint | null>(() => {
  if (telemetrySeries.value.length === 0)
    return null

  return telemetrySeries.value[telemetrySeries.value.length - 1]
})

const onlineCount = computed(() => devices.value.filter(d => d.deviceOnline).length)

// Último mensaje por cada dispositivo
const latestByDevice = computed<Record<string, TelemetryPoint>>(() => {
  const map: Record<string, TelemetryPoint> = {}
  for (const pt of telemetrySeries.value)
    map[pt.clientid] = pt

  return map
})

// ──────────────────────────────────────────────
//  Gráfica 1: Temperatura y Presión
// ──────────────────────────────────────────────
const envChartSeries = computed(() => [
  {
    name: 'Temperatura (°C)',
    data: telemetrySeries.value.map(p => p.temperature),
  },
  {
    name: 'Presión',
    data: telemetrySeries.value.map(p => p.pressure),
  },
])

const envChartOptions = computed(() => {
  const colors = vuetifyTheme.current.value.colors

  return {
    chart: {
      type: 'area',
      toolbar: { show: false },
      animations: { enabled: true, speed: 300 },
    },
    colors: [colors.error, colors.info],
    dataLabels: { enabled: false },
    stroke: { curve: 'smooth', width: 2 },
    fill: {
      type: 'gradient',
      gradient: { shadeIntensity: 0.9, opacityFrom: 0.3, opacityTo: 0.05 },
    },
    xaxis: {
      categories: telemetrySeries.value.map(p => p.label),
      labels: { style: { fontSize: '11px' } },
      tickAmount: 8,
    },
    yaxis: {
      labels: {
        formatter: (val: number | null) => (val === null || val === undefined ? '—' : val.toFixed(1)),
      },
    },
    legend: { position: 'top' },
    tooltip: { shared: true },
    noData: { text: 'Sin datos de telemetría en el rango seleccionado' },
  }
})

// ──────────────────────────────────────────────
//  Gráfica 2: Dimmer y Estado de Relés
// ──────────────────────────────────────────────
const controlChartSeries = computed(() => [
  {
    name: 'Dimmer (%)',
    data: telemetrySeries.value.map(p => p.dimmer),
  },
  {
    name: 'Relé 01 (ON=1 / OFF=0)',
    data: telemetrySeries.value.map(p => (p.relay01 === null ? null : (p.relay01 ? 1 : 0))),
  },
  {
    name: 'Relé 02 (ON=1 / OFF=0)',
    data: telemetrySeries.value.map(p => (p.relay02 === null ? null : (p.relay02 ? 1 : 0))),
  },
])

const controlChartOptions = computed(() => {
  const colors = vuetifyTheme.current.value.colors

  return {
    chart: {
      type: 'line',
      toolbar: { show: false },
      animations: { enabled: true, speed: 300 },
    },
    colors: [colors.primary, colors.success, colors.warning],
    dataLabels: { enabled: false },
    stroke: {
      curve: ['smooth', 'stepline', 'stepline'],
      width: [2.5, 2, 2],
    },
    xaxis: {
      categories: telemetrySeries.value.map(p => p.label),
      labels: { style: { fontSize: '11px' } },
      tickAmount: 8,
    },
    yaxis: {
      min: 0,
      labels: {
        formatter: (val: number | null) => (val === null || val === undefined ? '—' : `${Math.round(val)}`),
      },
    },
    legend: { position: 'top' },
    tooltip: { shared: true },
    noData: { text: 'Sin datos de control en el rango seleccionado' },
  }
})

// ──────────────────────────────────────────────
//  Carga de datos
// ──────────────────────────────────────────────
function computeFromIso(range: '1h' | '24h' | '7d' | 'all'): string | undefined {
  if (range === 'all')
    return undefined

  const now = Date.now()
  const offsets: Record<'1h' | '24h' | '7d', number> = {
    '1h': 60 * 60 * 1000,
    '24h': 24 * 60 * 60 * 1000,
    '7d': 7 * 24 * 60 * 60 * 1000,
  }

  return new Date(now - offsets[range]).toISOString()
}

async function fetchDashboard(showSpinner = true) {
  if (showSpinner)
    isLoading.value = true
  errorMessage.value = ''

  try {
    const [devicesRes, messagesRes] = await Promise.all([
      devicesService.getAll({ limit: 1000, offset: 0 }),
      messagesService.getAll({
        limit: 100,
        offset: 0,
        clientid: selectedClientId.value ?? undefined,
        from: computeFromIso(timeRange.value),
      }),
    ])

    devices.value = devicesRes.devices ?? []
    messages.value = messagesRes.messages ?? []
    lastUpdatedAt.value = new Date()
  }
  catch (err) {
    errorMessage.value = extractApiErrorMessage(err, 'No se pudo cargar el panel de telemetría.')
  }
  finally {
    isLoading.value = false
  }
}

function formatDateTime(iso: string | null | undefined): string {
  if (!iso)
    return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime()))
    return iso

  return d.toLocaleString('es-ES', {
    dateStyle: 'short',
    timeStyle: 'medium',
  })
}

watch([selectedClientId, timeRange], () => {
  fetchDashboard()
})

watch(autoRefresh, enabled => {
  if (refreshTimer) {
    clearInterval(refreshTimer)
    refreshTimer = null
  }
  if (enabled) {
    refreshTimer = setInterval(() => {
      fetchDashboard(false)
    }, REFRESH_MS)
  }
})

onMounted(() => {
  fetchDashboard()
  if (autoRefresh.value) {
    refreshTimer = setInterval(() => {
      fetchDashboard(false)
    }, REFRESH_MS)
  }
})

onUnmounted(() => {
  if (refreshTimer)
    clearInterval(refreshTimer)
})
</script>

<template>
  <div class="d-flex flex-column gap-6">
    <!-- Cabecera y filtros -->
    <VCard>
      <VCardItem>
        <template #prepend>
          <VIcon
            icon="tabler-activity-heartbeat"
            size="32"
            color="primary"
          />
        </template>

        <VCardTitle>Panel de Telemetría IoT</VCardTitle>
        <VCardSubtitle>
          Monitoreo de sensores, actuadores y estado de dispositivos en tiempo real
          <span v-if="lastUpdatedAt"> · Actualizado: {{ lastUpdatedAt.toLocaleTimeString('es-ES') }}</span>
        </VCardSubtitle>

        <template #append>
          <div class="d-flex flex-wrap align-center gap-3">
            <VSwitch
              v-model="autoRefresh"
              label="Auto 15s"
              density="compact"
              hide-details
              color="primary"
            />
            <VBtn
              color="primary"
              variant="tonal"
              prepend-icon="tabler-refresh"
              :loading="isLoading"
              @click="fetchDashboard()"
            >
              Actualizar
            </VBtn>
          </div>
        </template>
      </VCardItem>

      <VCardText>
        <VRow>
          <VCol
            cols="12"
            md="6"
          >
            <VSelect
              v-model="selectedClientId"
              :items="deviceOptions"
              label="Dispositivo"
              prepend-inner-icon="tabler-cpu"
              density="comfortable"
              hide-details
            />
          </VCol>
          <VCol
            cols="12"
            md="6"
          >
            <VSelect
              v-model="timeRange"
              :items="timeRangeOptions"
              label="Rango temporal"
              prepend-inner-icon="tabler-clock"
              density="comfortable"
              hide-details
            />
          </VCol>
        </VRow>
      </VCardText>
    </VCard>

    <VAlert
      v-if="errorMessage"
      type="error"
      variant="tonal"
      closable
      @click:close="errorMessage = ''"
    >
      {{ errorMessage }}
    </VAlert>

    <!-- Tarjetas KPI -->
    <VRow>
      <VCol
        cols="12"
        sm="6"
        md="3"
      >
        <VCard>
          <VCardText class="d-flex align-center justify-space-between">
            <div>
              <div class="text-caption text-medium-emphasis">
                Dispositivos Online
              </div>
              <div class="text-h4 font-weight-bold mt-1">
                {{ onlineCount }} / {{ devices.length }}
              </div>
              <div class="text-caption text-medium-emphasis mt-1">
                {{ devices.length - onlineCount }} offline
              </div>
            </div>
            <VAvatar
              color="success"
              variant="tonal"
              size="44"
            >
              <VIcon icon="tabler-wifi" />
            </VAvatar>
          </VCardText>
        </VCard>
      </VCol>

      <VCol
        cols="12"
        sm="6"
        md="3"
      >
        <VCard>
          <VCardText class="d-flex align-center justify-space-between">
            <div>
              <div class="text-caption text-medium-emphasis">
                Temperatura Actual
              </div>
              <div class="text-h4 font-weight-bold mt-1">
                {{ latestPoint?.temperature !== null && latestPoint?.temperature !== undefined ? `${latestPoint.temperature.toFixed(1)} °C` : '—' }}
              </div>
              <div class="text-caption text-medium-emphasis mt-1">
                {{ latestPoint ? latestPoint.clientid : 'Sin lecturas' }}
              </div>
            </div>
            <VAvatar
              color="error"
              variant="tonal"
              size="44"
            >
              <VIcon icon="tabler-temperature" />
            </VAvatar>
          </VCardText>
        </VCard>
      </VCol>

      <VCol
        cols="12"
        sm="6"
        md="3"
      >
        <VCard>
          <VCardText class="d-flex align-center justify-space-between">
            <div>
              <div class="text-caption text-medium-emphasis">
                Presión / Dimmer
              </div>
              <div class="text-h4 font-weight-bold mt-1">
                {{ latestPoint?.pressure !== null && latestPoint?.pressure !== undefined ? latestPoint.pressure.toFixed(1) : '—' }}
              </div>
              <div class="text-caption text-medium-emphasis mt-1">
                Dimmer: {{ latestPoint?.dimmer !== null && latestPoint?.dimmer !== undefined ? `${latestPoint.dimmer}%` : '—' }}
              </div>
            </div>
            <VAvatar
              color="info"
              variant="tonal"
              size="44"
            >
              <VIcon icon="tabler-gauge" />
            </VAvatar>
          </VCardText>
        </VCard>
      </VCol>

      <VCol
        cols="12"
        sm="6"
        md="3"
      >
        <VCard>
          <VCardText class="d-flex align-center justify-space-between">
            <div>
              <div class="text-caption text-medium-emphasis">
                Relés (Último estado)
              </div>
              <div class="d-flex align-center gap-2 mt-2">
                <VChip
                  size="small"
                  :color="latestPoint?.relay01 ? 'success' : 'secondary'"
                  variant="tonal"
                >
                  R1: {{ latestPoint?.relay01 === null || latestPoint?.relay01 === undefined ? '—' : (latestPoint.relay01 ? 'ON' : 'OFF') }}
                </VChip>
                <VChip
                  size="small"
                  :color="latestPoint?.relay02 ? 'success' : 'secondary'"
                  variant="tonal"
                >
                  R2: {{ latestPoint?.relay02 === null || latestPoint?.relay02 === undefined ? '—' : (latestPoint.relay02 ? 'ON' : 'OFF') }}
                </VChip>
              </div>
              <div class="text-caption text-medium-emphasis mt-2">
                Muestras: {{ telemetrySeries.length }}
              </div>
            </div>
            <VAvatar
              color="warning"
              variant="tonal"
              size="44"
            >
              <VIcon icon="tabler-toggle-right" />
            </VAvatar>
          </VCardText>
        </VCard>
      </VCol>
    </VRow>

    <!-- Gráficas -->
    <VRow>
      <VCol
        cols="12"
        lg="6"
      >
        <VCard>
          <VCardItem>
            <VCardTitle>Temperatura y Presión</VCardTitle>
            <VCardSubtitle>Serie temporal de sensores ambientales</VCardSubtitle>
          </VCardItem>
          <VCardText>
            <VueApexCharts
              type="area"
              height="300"
              :options="envChartOptions"
              :series="envChartSeries"
            />
          </VCardText>
        </VCard>
      </VCol>

      <VCol
        cols="12"
        lg="6"
      >
        <VCard>
          <VCardItem>
            <VCardTitle>Dimmer y Estado de Relés</VCardTitle>
            <VCardSubtitle>Histórico de actuadores y salidas</VCardSubtitle>
          </VCardItem>
          <VCardText>
            <VueApexCharts
              type="line"
              height="300"
              :options="controlChartOptions"
              :series="controlChartSeries"
            />
          </VCardText>
        </VCard>
      </VCol>
    </VRow>

    <!-- Tabla de estado por dispositivo -->
    <VCard>
      <VCardItem>
        <VCardTitle>Dispositivos y Última Telemetría</VCardTitle>
        <template #append>
          <div class="d-flex gap-2">
            <VBtn
              size="small"
              variant="tonal"
              color="primary"
              :to="{ name: 'devices' }"
              prepend-icon="tabler-cpu"
            >
              Gestionar Dispositivos
            </VBtn>
            <VBtn
              size="small"
              variant="tonal"
              color="secondary"
              :to="{ name: 'messages' }"
              prepend-icon="tabler-message-dots"
            >
              Ver Mensajes
            </VBtn>
          </div>
        </template>
      </VCardItem>

      <VTable density="comfortable">
        <thead>
          <tr>
            <th>Dispositivo</th>
            <th>Serial</th>
            <th>Estado</th>
            <th>Temp.</th>
            <th>Presión</th>
            <th>Dimmer</th>
            <th>Relés</th>
            <th>Última conexión</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="devices.length === 0">
            <td
              colspan="8"
              class="text-center text-medium-emphasis py-6"
            >
              No hay dispositivos registrados todavía. Crea uno en la sección <strong>Dispositivos</strong> para comenzar a recibir telemetría.
            </td>
          </tr>
          <tr
            v-for="device in devices"
            :key="device.id"
          >
            <td class="font-weight-medium">
              {{ device.deviceName }}
            </td>
            <td>
              <code>{{ device.deviceSerial }}</code>
            </td>
            <td>
              <VChip
                size="small"
                :color="device.deviceOnline ? 'success' : 'secondary'"
                variant="tonal"
              >
                {{ device.deviceOnline ? 'Online' : 'Offline' }}
              </VChip>
            </td>
            <td>
              {{ latestByDevice[device.deviceSerial]?.temperature !== null && latestByDevice[device.deviceSerial]?.temperature !== undefined ? `${latestByDevice[device.deviceSerial].temperature?.toFixed(1)} °C` : '—' }}
            </td>
            <td>
              {{ latestByDevice[device.deviceSerial]?.pressure !== null && latestByDevice[device.deviceSerial]?.pressure !== undefined ? latestByDevice[device.deviceSerial].pressure?.toFixed(1) : '—' }}
            </td>
            <td>
              {{ latestByDevice[device.deviceSerial]?.dimmer !== null && latestByDevice[device.deviceSerial]?.dimmer !== undefined ? `${latestByDevice[device.deviceSerial].dimmer}%` : '—' }}
            </td>
            <td>
              <div class="d-flex gap-1">
                <VChip
                  size="x-small"
                  :color="latestByDevice[device.deviceSerial]?.relay01 ? 'success' : 'secondary'"
                >
                  R1
                </VChip>
                <VChip
                  size="x-small"
                  :color="latestByDevice[device.deviceSerial]?.relay02 ? 'success' : 'secondary'"
                >
                  R2
                </VChip>
              </div>
            </td>
            <td class="text-caption">
              {{ formatDateTime(device.deviceLastseen) }}
            </td>
          </tr>
        </tbody>
      </VTable>
    </VCard>
  </div>
</template>
