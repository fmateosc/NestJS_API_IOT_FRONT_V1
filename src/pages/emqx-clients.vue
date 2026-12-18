<script setup lang="ts">
import { extractApiErrorMessage } from '@/services/api'
import { emqxService } from '@/services/emqx.service'
import type { EmqxClient } from '@/types/emqx'

definePage({
  meta: {
    requiresRoot: true,
  },
})

// ──────────────────────────────────────────────
//  Estado
// ──────────────────────────────────────────────
const clients = ref<EmqxClient[]>([])
const isLoading = ref(true)
const errorMessage = ref('')
const lastUpdatedAt = ref<Date | null>(null)

// Auto-refresh cada 60 segundos con cuenta atrás visible
const REFRESH_INTERVAL_S = 60
const secondsToNextRefresh = ref(REFRESH_INTERVAL_S)
let refreshInterval: ReturnType<typeof setInterval> | undefined
let countdownInterval: ReturnType<typeof setInterval> | undefined

// ──────────────────────────────────────────────
//  Tabla
// ──────────────────────────────────────────────
const headers = [
  { title: 'Cliente', key: 'clientid', sortable: true },
  { title: 'Usuario', key: 'username', sortable: true },
  { title: 'IP', key: 'ip_address', sortable: false },
  { title: 'Protocolo', key: 'proto_name', sortable: false },
  { title: 'Conectado desde', key: 'connected_at', sortable: true },
  { title: 'Suscripciones', key: 'subscriptions_cnt', sortable: true, align: 'end' as const },
  { title: 'Msgs recibidos', key: 'recv_msg', sortable: true, align: 'end' as const },
  { title: 'Msgs enviados', key: 'send_msg', sortable: true, align: 'end' as const },
]

const search = ref('')

const connectedCount = computed(() => clients.value.filter(c => c.connected).length)

// ──────────────────────────────────────────────
//  Carga de datos
// ──────────────────────────────────────────────
async function fetchClients(showSpinner = true) {
  if (showSpinner)
    isLoading.value = true
  errorMessage.value = ''

  try {
    const response = await emqxService.getClients()

    clients.value = response.clients ?? []
    lastUpdatedAt.value = new Date()
  }
  catch (err) {
    errorMessage.value = extractApiErrorMessage(err, 'No se pudo obtener la lista de clientes EMQX.')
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
  await fetchClients()
}

// ──────────────────────────────────────────────
//  Ciclo de vida
// ──────────────────────────────────────────────
onMounted(async () => {
  await fetchClients()

  refreshInterval = setInterval(() => {
    fetchClients(false)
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
//  Helpers de formato
// ──────────────────────────────────────────────
function formatDate(iso?: string): string {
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
    second: '2-digit',
  })
}

function formatNumber(n?: number): string {
  return typeof n === 'number' ? n.toLocaleString('es-ES') : '—'
}
</script>

<template>
  <div>
    <VCard>
      <VCardItem>
        <template #prepend>
          <VIcon
            icon="tabler-antenna-bars-5"
            size="32"
            color="primary"
          />
        </template>

        <VCardTitle>Clientes EMQX</VCardTitle>
        <VCardSubtitle>
          Clientes MQTT conectados al broker en tiempo real
        </VCardSubtitle>

        <template #append>
          <div class="d-flex align-center gap-4">
            <VChip
              color="success"
              variant="tonal"
              size="small"
            >
              {{ connectedCount }} conectado{{ connectedCount === 1 ? '' : 's' }}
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

      <VCardText class="d-flex justify-end pb-0">
        <div style="max-inline-size: 280px; inline-size: 100%;">
          <VTextField
            v-model="search"
            density="compact"
            variant="outlined"
            placeholder="Buscar cliente o usuario…"
            prepend-inner-icon="tabler-search"
            clearable
            hide-details
          />
        </div>
      </VCardText>

      <VDataTable
        :headers="headers"
        :items="clients"
        :search="search"
        :loading="isLoading"
        items-per-page-text="Filas por página"
        :no-data-text="isLoading ? 'Cargando…' : 'No hay clientes conectados al broker.'"
        loading-text="Consultando el broker EMQX…"
        hover
      >
        <template #item.clientid="{ item }">
          <span class="font-weight-medium text-high-emphasis">{{ item.clientid }}</span>
        </template>

        <template #item.ip_address="{ item }">
          {{ item.ip_address ?? '—' }}<template v-if="item.port">:{{ item.port }}</template>
        </template>

        <template #item.proto_name="{ item }">
          <VChip
            size="x-small"
            variant="tonal"
            color="info"
          >
            {{ item.proto_name ?? 'MQTT' }} v{{ item.proto_ver ?? '?' }}
          </VChip>
        </template>

        <template #item.connected_at="{ item }">
          {{ formatDate(item.connected_at) }}
        </template>

        <template #item.subscriptions_cnt="{ item }">
          {{ formatNumber(item.subscriptions_cnt) }}
        </template>

        <template #item.recv_msg="{ item }">
          {{ formatNumber(item.recv_msg) }}
        </template>

        <template #item.send_msg="{ item }">
          {{ formatNumber(item.send_msg) }}
        </template>
      </VDataTable>
    </VCard>
  </div>
</template>
