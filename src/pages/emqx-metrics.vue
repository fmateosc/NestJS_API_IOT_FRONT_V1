<script setup lang="ts">
import { useTheme } from 'vuetify'
import { extractApiErrorMessage } from '@/services/api'
import { emqxService } from '@/services/emqx.service'
import type {
  EmqxBridgeItem,
  EmqxTopicItem,
  GetEmqxBrokerMetricsResponse,
} from '@/types/emqx'

definePage({
  meta: {
    requiresRoot: true,
  },
})

const vuetifyTheme = useTheme()

// ──────────────────────────────────────────────
//  Estado y auto-refresh
// ──────────────────────────────────────────────
const data = ref<GetEmqxBrokerMetricsResponse | null>(null)
const bridges = ref<EmqxBridgeItem[]>([])
const topics = ref<EmqxTopicItem[]>([])
const topicSearch = ref('')
const isLoading = ref(true)
const errorMessage = ref('')
const lastUpdatedAt = ref<Date | null>(null)

const REFRESH_INTERVAL_S = 30
const secondsToNextRefresh = ref(REFRESH_INTERVAL_S)
let refreshInterval: ReturnType<typeof setInterval> | undefined
let countdownInterval: ReturnType<typeof setInterval> | undefined

// Historial en sesión para la gráfica de tasas en vivo (máx. 20 muestras)
interface RateSample {
  label: string
  received: number
  sent: number
  dropped: number
}
const MAX_SAMPLES = 20
const rateHistory = ref<RateSample[]>([])

// ──────────────────────────────────────────────
//  Carga de métricas
// ──────────────────────────────────────────────
async function fetchMetrics(showSpinner = true) {
  if (showSpinner)
    isLoading.value = true
  errorMessage.value = ''

  try {
    const [response, bridgesRes, topicsRes] = await Promise.all([
      emqxService.getMetrics(),
      emqxService.getBridges().catch(() => ({ bridges: [] as EmqxBridgeItem[] })),
      emqxService.getTopics().catch(() => ({ topics: [] as EmqxTopicItem[] })),
    ])

    data.value = response
    bridges.value = bridgesRes.bridges ?? []
    topics.value = topicsRes.topics ?? []
    lastUpdatedAt.value = new Date()

    const nowLabel = lastUpdatedAt.value.toLocaleTimeString('es-ES', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })

    const nextSample: RateSample = {
      label: nowLabel,
      received: Number(response.monitor?.received_msg_rate ?? 0),
      sent: Number(response.monitor?.sent_msg_rate ?? 0),
      dropped: Number(response.monitor?.dropped_msg_rate ?? 0),
    }

    rateHistory.value = [...rateHistory.value.slice(-(MAX_SAMPLES - 1)), nextSample]
  }
  catch (err) {
    errorMessage.value = extractApiErrorMessage(err, 'No se pudieron obtener las métricas de EMQX.')
  }
  finally {
    isLoading.value = false
  }
}

function resetCountdown() {
  secondsToNextRefresh.value = REFRESH_INTERVAL_S
}

async function manualRefresh() {
  resetCountdown()
  await fetchMetrics()
}

onMounted(async () => {
  await fetchMetrics()

  refreshInterval = setInterval(() => {
    fetchMetrics(false)
    resetCountdown()
  }, REFRESH_INTERVAL_S * 1000)

  countdownInterval = setInterval(() => {
    if (secondsToNextRefresh.value > 0)
      secondsToNextRefresh.value -= 1
  }, 1000)
})

onUnmounted(() => {
  if (refreshInterval)
    clearInterval(refreshInterval)
  if (countdownInterval)
    clearInterval(countdownInterval)
})

// ──────────────────────────────────────────────
//  Computed KPIs y Nodo
// ──────────────────────────────────────────────
const primaryNode = computed(() => data.value?.nodes?.[0] ?? null)
const stats = computed(() => data.value?.stats ?? {})
const metrics = computed(() => data.value?.metrics ?? {})
const monitor = computed(() => data.value?.monitor ?? null)

const liveConnections = computed(() =>
  monitor.value?.live_connections
  ?? stats.value['live_connections.count']
  ?? primaryNode.value?.live_connections
  ?? 0,
)
const totalConnections = computed(() =>
  monitor.value?.connections
  ?? stats.value['connections.count']
  ?? primaryNode.value?.connections
  ?? 0,
)
const maxConnections = computed(() => stats.value['connections.max'] ?? 0)

const activeSubscriptions = computed(() =>
  monitor.value?.subscriptions ?? stats.value['subscriptions.count'] ?? 0,
)
const activeTopics = computed(() =>
  monitor.value?.topics ?? stats.value['topics.count'] ?? 0,
)
const retainedCount = computed(() =>
  monitor.value?.retained_msg_count ?? stats.value['retained.count'] ?? 0,
)

const receivedRate = computed(() => Number(monitor.value?.received_msg_rate ?? 0))
const sentRate = computed(() => Number(monitor.value?.sent_msg_rate ?? 0))
const droppedRate = computed(() => Number(monitor.value?.dropped_msg_rate ?? 0))
const totalDropped = computed(() => metrics.value['messages.dropped'] ?? 0)

// Memoria del nodo EMQX (puede venir como bytes numéricos o string "123M")
function parseMemoryBytes(val?: number | string): number | null {
  if (typeof val === 'number' && Number.isFinite(val))
    return val
  if (typeof val !== 'string')
    return null
  const match = val.trim().match(/^([\d.]+)\s*([KMGTP]?)(B?)$/i)
  if (!match)
    return null
  const num = Number.parseFloat(match[1])
  const unit = match[2].toUpperCase()
  const multipliers: Record<string, number> = {
    '': 1,
    K: 1024,
    M: 1024 ** 2,
    G: 1024 ** 3,
    T: 1024 ** 4,
  }
  return num * (multipliers[unit] ?? 1)
}

const memoryUsedBytes = computed(() => parseMemoryBytes(primaryNode.value?.memory_used))
const memoryTotalBytes = computed(() => parseMemoryBytes(primaryNode.value?.memory_total))
const memoryPercent = computed(() => {
  if (!memoryUsedBytes.value || !memoryTotalBytes.value)
    return 0
  return Math.min(100, Math.round((memoryUsedBytes.value / memoryTotalBytes.value) * 100))
})

// ──────────────────────────────────────────────
//  Helpers de formato
// ──────────────────────────────────────────────
function formatNumber(n?: number): string {
  return typeof n === 'number' ? n.toLocaleString('es-ES') : '0'
}

function formatBytes(bytes?: number | null): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes))
    return '—'
  if (bytes === 0)
    return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)))
  const value = bytes / 1024 ** i
  return `${value.toFixed(i === 0 ? 0 : 2)} ${units[i]}`
}

function formatUptime(msOrSec?: number): string {
  if (typeof msOrSec !== 'number' || !Number.isFinite(msOrSec))
    return '—'
  // EMQX /api/v5/nodes devuelve uptime en milisegundos
  const totalSec = msOrSec > 1e8 ? Math.floor(msOrSec / 1000) : Math.floor(msOrSec)
  const days = Math.floor(totalSec / 86400)
  const hours = Math.floor((totalSec % 86400) / 3600)
  const mins = Math.floor((totalSec % 3600) / 60)
  if (days > 0)
    return `${days}d ${hours}h ${mins}m`
  if (hours > 0)
    return `${hours}h ${mins}m`
  return `${mins}m`
}

// ──────────────────────────────────────────────
//  Gráfica ApexCharts (Tasa msg/s en vivo)
// ──────────────────────────────────────────────
const chartSeries = computed(() => [
  {
    name: 'Recibidos /s',
    data: rateHistory.value.map(s => s.received),
  },
  {
    name: 'Enviados /s',
    data: rateHistory.value.map(s => s.sent),
  },
  {
    name: 'Descartados /s',
    data: rateHistory.value.map(s => s.dropped),
  },
])

const chartOptions = computed(() => {
  const colors = vuetifyTheme.current.value.colors
  return {
    chart: {
      type: 'area',
      toolbar: { show: false },
      animations: { enabled: true, speed: 350 },
    },
    colors: [colors.primary, colors.success, colors.error],
    dataLabels: { enabled: false },
    stroke: { curve: 'smooth', width: 2 },
    fill: {
      type: 'gradient',
      gradient: { shadeIntensity: 0.9, opacityFrom: 0.35, opacityTo: 0.05 },
    },
    xaxis: {
      categories: rateHistory.value.map(s => s.label),
      labels: { style: { fontSize: '11px' } },
    },
    yaxis: {
      min: 0,
      labels: {
        formatter: (val: number) => `${val.toFixed(0)}`,
      },
    },
    legend: { position: 'top' },
    tooltip: { shared: true },
  }
})

// ──────────────────────────────────────────────
//  Tablas de contadores acumulados
// ──────────────────────────────────────────────
const trafficCounters = computed(() => [
  { label: 'Mensajes recibidos', value: formatNumber(metrics.value['messages.received']), icon: 'tabler-arrow-down-left', color: 'primary' },
  { label: 'Mensajes enviados', value: formatNumber(metrics.value['messages.sent']), icon: 'tabler-arrow-up-right', color: 'success' },
  { label: 'Publicaciones (PUBLISH)', value: formatNumber(metrics.value['messages.publish']), icon: 'tabler-send', color: 'info' },
  { label: 'Entregas (DELIVER)', value: formatNumber(metrics.value['messages.deliver']), icon: 'tabler-package', color: 'secondary' },
  { label: 'Mensajes QoS 0 / 1 / 2', value: `${formatNumber(metrics.value['messages.qos0.received'])} / ${formatNumber(metrics.value['messages.qos1.received'])} / ${formatNumber(metrics.value['messages.qos2.received'])}`, icon: 'tabler-layers-intersect', color: 'info' },
  { label: 'Sin suscriptores (dropped)', value: formatNumber(metrics.value['messages.dropped.no_subscribers']), icon: 'tabler-bell-off', color: 'warning' },
  { label: 'Bytes recibidos', value: formatBytes(metrics.value['bytes.received']), icon: 'tabler-download', color: 'primary' },
  { label: 'Bytes enviados', value: formatBytes(metrics.value['bytes.sent']), icon: 'tabler-upload', color: 'success' },
])
</script>

<template>
  <div class="d-flex flex-column gap-6">
    <!-- Cabecera -->
    <VCard>
      <VCardItem>
        <template #prepend>
          <VIcon
            icon="tabler-chart-bar"
            size="32"
            color="primary"
          />
        </template>

        <VCardTitle>Métricas del Broker EMQX</VCardTitle>
        <VCardSubtitle>
          Salud del nodo, tasas de tráfico en tiempo real y contadores acumulados (solo ROOT)
        </VCardSubtitle>

        <template #append>
          <div class="d-flex align-center gap-4">
            <VChip
              v-if="primaryNode"
              :color="primaryNode.node_status === 'running' ? 'success' : 'warning'"
              variant="tonal"
              size="small"
            >
              {{ primaryNode.node_status ?? 'desconocido' }}
            </VChip>

            <span
              v-if="lastUpdatedAt"
              class="text-body-2 text-disabled"
            >
              Actualiza en {{ secondsToNextRefresh }}s
            </span>

            <VBtn
              variant="tonal"
              size="small"
              prepend-icon="tabler-refresh"
              :loading="isLoading"
              @click="manualRefresh"
            >
              Actualizar
            </VBtn>
          </div>
        </template>
      </VCardItem>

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
    </VCard>

    <!-- KPIs principales -->
    <VRow>
      <VCol
        cols="12"
        sm="6"
        md="3"
      >
        <VCard>
          <VCardText class="d-flex justify-space-between align-center">
            <div>
              <div class="text-body-2 text-disabled">
                Conexiones activas
              </div>
              <div class="text-h4 font-weight-bold mt-1">
                {{ formatNumber(liveConnections) }}
              </div>
              <div class="text-caption text-medium-emphasis mt-1">
                Sesiones: {{ formatNumber(totalConnections) }} · Pico: {{ formatNumber(maxConnections) }}
              </div>
            </div>
            <VAvatar
              color="primary"
              variant="tonal"
              rounded
              size="44"
            >
              <VIcon icon="tabler-plug-connected" />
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
          <VCardText class="d-flex justify-space-between align-center">
            <div>
              <div class="text-body-2 text-disabled">
                Suscripciones / Tópicos
              </div>
              <div class="text-h4 font-weight-bold mt-1">
                {{ formatNumber(activeSubscriptions) }}
              </div>
              <div class="text-caption text-medium-emphasis mt-1">
                Tópicos: {{ formatNumber(activeTopics) }} · Retenidos: {{ formatNumber(retainedCount) }}
              </div>
            </div>
            <VAvatar
              color="info"
              variant="tonal"
              rounded
              size="44"
            >
              <VIcon icon="tabler-tags" />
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
          <VCardText class="d-flex justify-space-between align-center">
            <div>
              <div class="text-body-2 text-disabled">
                Tasa de mensajes
              </div>
              <div class="text-h4 font-weight-bold mt-1">
                {{ receivedRate }} / {{ sentRate }} <span class="text-body-2 font-weight-regular">msg/s</span>
              </div>
              <div class="text-caption text-medium-emphasis mt-1">
                Recibidos /s · Enviados /s
              </div>
            </div>
            <VAvatar
              color="success"
              variant="tonal"
              rounded
              size="44"
            >
              <VIcon icon="tabler-activity-heartbeat" />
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
          <VCardText class="d-flex justify-space-between align-center">
            <div>
              <div class="text-body-2 text-disabled">
                Mensajes descartados
              </div>
              <div class="text-h4 font-weight-bold mt-1">
                {{ formatNumber(totalDropped) }}
              </div>
              <div class="text-caption text-medium-emphasis mt-1">
                Tasa actual: {{ droppedRate }} msg/s
              </div>
            </div>
            <VAvatar
              :color="totalDropped > 0 ? 'warning' : 'secondary'"
              variant="tonal"
              rounded
              size="44"
            >
              <VIcon icon="tabler-alert-triangle" />
            </VAvatar>
          </VCardText>
        </VCard>
      </VCol>
    </VRow>

    <!-- Gráfica en vivo + Salud del Nodo -->
    <VRow>
      <VCol
        cols="12"
        md="8"
      >
        <VCard class="h-100">
          <VCardItem>
            <VCardTitle>Tráfico MQTT en vivo (msg/s)</VCardTitle>
            <VCardSubtitle>Muestreo automático cada {{ REFRESH_INTERVAL_S }}s durante la sesión</VCardSubtitle>
          </VCardItem>
          <VCardText>
            <VueApexCharts
              type="area"
              height="280"
              :options="chartOptions"
              :series="chartSeries"
            />
          </VCardText>
        </VCard>
      </VCol>

      <VCol
        cols="12"
        md="4"
      >
        <VCard class="h-100">
          <VCardItem>
            <VCardTitle>Salud del Nodo EMQX</VCardTitle>
            <VCardSubtitle>{{ primaryNode?.node ?? 'Sin datos de nodo' }}</VCardSubtitle>
          </VCardItem>

          <VCardText class="d-flex flex-column gap-4">
            <div class="d-flex justify-space-between">
              <span class="text-body-2 text-disabled">Versión EMQX</span>
              <span class="font-weight-medium">{{ primaryNode?.version ?? '—' }} (OTP {{ primaryNode?.otp_release ?? '—' }})</span>
            </div>

            <div class="d-flex justify-space-between">
              <span class="text-body-2 text-disabled">Uptime</span>
              <span class="font-weight-medium">{{ formatUptime(primaryNode?.uptime) }}</span>
            </div>

            <div>
              <div class="d-flex justify-space-between mb-1">
                <span class="text-body-2 text-disabled">Memoria RAM</span>
                <span class="font-weight-medium">
                  {{ formatBytes(memoryUsedBytes) }} / {{ formatBytes(memoryTotalBytes) }} ({{ memoryPercent }}%)
                </span>
              </div>
              <VProgressLinear
                :model-value="memoryPercent"
                :color="memoryPercent > 85 ? 'error' : memoryPercent > 65 ? 'warning' : 'primary'"
                height="8"
                rounded
              />
            </div>

            <div class="d-flex justify-space-between">
              <span class="text-body-2 text-disabled">Carga CPU (1m / 5m / 15m)</span>
              <span class="font-weight-medium">
                {{ primaryNode?.load1 ?? '—' }} / {{ primaryNode?.load5 ?? '—' }} / {{ primaryNode?.load15 ?? '—' }}
              </span>
            </div>

            <div class="d-flex justify-space-between">
              <span class="text-body-2 text-disabled">Procesos Erlang</span>
              <span class="font-weight-medium">
                {{ formatNumber(primaryNode?.process_used) }} / {{ formatNumber(primaryNode?.process_available) }}
              </span>
            </div>

            <div class="d-flex justify-space-between">
              <span class="text-body-2 text-disabled">Max File Descriptors</span>
              <span class="font-weight-medium">{{ formatNumber(primaryNode?.max_fds) }}</span>
            </div>
          </VCardText>
        </VCard>
      </VCol>
    </VRow>

    <!-- Contadores acumulados -->
    <VCard>
      <VCardItem>
        <VCardTitle>Contadores acumulados del Broker</VCardTitle>
        <VCardSubtitle>Totales desde el último arranque del nodo EMQX</VCardSubtitle>
      </VCardItem>
      <VDivider />
      <VCardText>
        <VRow>
          <VCol
            v-for="item in trafficCounters"
            :key="item.label"
            cols="12"
            sm="6"
            md="3"
          >
            <div class="d-flex align-center gap-3 pa-2">
              <VAvatar
                :color="item.color"
                variant="tonal"
                size="38"
                rounded
              >
                <VIcon
                  :icon="item.icon"
                  size="20"
                />
              </VAvatar>
              <div>
                <div class="text-caption text-disabled">
                  {{ item.label }}
                </div>
                <div class="text-subtitle-1 font-weight-semibold">
                  {{ item.value }}
                </div>
              </div>
            </div>
          </VCol>
        </VRow>
      </VCardText>
    </VCard>

    <!-- Data Bridges / Webhooks y Tópicos activos -->
    <VRow>
      <VCol
        cols="12"
        md="6"
      >
        <VCard class="h-100">
          <VCardItem>
            <template #prepend>
              <VIcon
                icon="tabler-webhook"
                size="26"
                color="primary"
              />
            </template>
            <VCardTitle>Data Bridges / Webhooks</VCardTitle>
            <VCardSubtitle>Estado del envío de telemetría hacia tu API</VCardSubtitle>
          </VCardItem>
          <VDivider />
          <VDataTable
            :headers="[
              { title: 'Nombre', key: 'name' },
              { title: 'Tópico local', key: 'local_topic' },
              { title: 'Estado', key: 'status' },
              { title: 'Activo', key: 'enable' },
            ]"
            :items="bridges"
            :loading="isLoading"
            items-per-page-text="Filas"
            no-data-text="No hay Data Bridges configurados."
            density="compact"
            hover
          >
            <template #item.status="{ item }">
              <VChip
                size="x-small"
                variant="tonal"
                :color="item.status === 'connected' ? 'success' : 'error'"
              >
                {{ item.status ?? 'desconocido' }}
              </VChip>
            </template>
            <template #item.enable="{ item }">
              <VChip
                size="x-small"
                variant="tonal"
                :color="item.enable ? 'primary' : 'secondary'"
              >
                {{ item.enable ? 'Sí' : 'No' }}
              </VChip>
            </template>
          </VDataTable>
        </VCard>
      </VCol>

      <VCol
        cols="12"
        md="6"
      >
        <VCard class="h-100">
          <VCardItem>
            <template #prepend>
              <VIcon
                icon="tabler-list-tree"
                size="26"
                color="info"
              />
            </template>
            <VCardTitle>Tópicos activos</VCardTitle>
            <VCardSubtitle>{{ topics.length }} tópico{{ topics.length === 1 ? '' : 's' }} con suscriptores</VCardSubtitle>
            <template #append>
              <div style="max-inline-size: 200px; inline-size: 100%;">
                <VTextField
                  v-model="topicSearch"
                  density="compact"
                  variant="outlined"
                  placeholder="Filtrar tópico…"
                  prepend-inner-icon="tabler-search"
                  clearable
                  hide-details
                />
              </div>
            </template>
          </VCardItem>
          <VDivider />
          <VDataTable
            :headers="[
              { title: 'Tópico', key: 'topic' },
              { title: 'Nodo', key: 'node' },
            ]"
            :items="topics"
            :search="topicSearch"
            :loading="isLoading"
            items-per-page-text="Filas"
            no-data-text="No hay tópicos activos."
            density="compact"
            hover
          />
        </VCard>
      </VCol>
    </VRow>
  </div>
</template>
