<script setup lang="ts">
import { extractApiErrorMessage } from '@/services/api'
import { emqxService } from '@/services/emqx.service'
import type {
  EmqxBanAs,
  EmqxBannedItem,
  EmqxClient,
  EmqxClientSubscription,
} from '@/types/emqx'

definePage({
  meta: {
    requiresRoot: true,
  },
})

// ──────────────────────────────────────────────
//  Estado principal
// ──────────────────────────────────────────────
const clients = ref<EmqxClient[]>([])
const bannedList = ref<EmqxBannedItem[]>([])
const isLoading = ref(true)
const errorMessage = ref('')
const actionSuccess = ref('')
const lastUpdatedAt = ref<Date | null>(null)

// Auto-refresh cada 60 segundos con cuenta atrás visible
const REFRESH_INTERVAL_S = 60
const secondsToNextRefresh = ref(REFRESH_INTERVAL_S)
let refreshInterval: ReturnType<typeof setInterval> | undefined
let countdownInterval: ReturnType<typeof setInterval> | undefined

// ──────────────────────────────────────────────
//  Tabla Clientes
// ──────────────────────────────────────────────
const headers = [
  { title: 'Cliente', key: 'clientid', sortable: true },
  { title: 'Estado', key: 'connected', sortable: true },
  { title: 'Usuario', key: 'username', sortable: true },
  { title: 'IP', key: 'ip_address', sortable: false },
  { title: 'Protocolo', key: 'proto_name', sortable: false },
  { title: 'Conectado desde', key: 'connected_at', sortable: true },
  { title: 'Suscripciones', key: 'subscriptions_cnt', sortable: true, align: 'end' as const },
  { title: 'Msgs rec / env', key: 'recv_msg', sortable: true, align: 'end' as const },
  { title: 'Acciones', key: 'actions', sortable: false, align: 'end' as const },
]

const bannedHeaders = [
  { title: 'Tipo', key: 'as', sortable: true },
  { title: 'Identificador', key: 'who', sortable: true },
  { title: 'Motivo', key: 'reason', sortable: false },
  { title: 'Por', key: 'by', sortable: false },
  { title: 'Expira', key: 'until', sortable: false },
  { title: 'Acciones', key: 'actions', sortable: false, align: 'end' as const },
]

const search = ref('')
const connectedCount = computed(() => clients.value.filter(c => c.connected).length)

// ──────────────────────────────────────────────
//  Diálogo Suscripciones
// ──────────────────────────────────────────────
const subsDialog = ref(false)
const subsLoading = ref(false)
const subsClient = ref<EmqxClient | null>(null)
const subsList = ref<EmqxClientSubscription[]>([])

async function openSubscriptions(client: EmqxClient) {
  subsClient.value = client
  subsList.value = []
  subsDialog.value = true
  subsLoading.value = true
  try {
    const res = await emqxService.getClientSubscriptions(client.clientid)

    subsList.value = res.subscriptions ?? []
  }
  catch (err) {
    errorMessage.value = extractApiErrorMessage(err, 'No se pudieron cargar las suscripciones del cliente.')
  }
  finally {
    subsLoading.value = false
  }
}

// ──────────────────────────────────────────────
//  Diálogo Expulsar (Kick)
// ──────────────────────────────────────────────
const kickDialog = ref(false)
const kickLoading = ref(false)
const kickTarget = ref<EmqxClient | null>(null)

function openKick(client: EmqxClient) {
  kickTarget.value = client
  kickDialog.value = true
}

async function confirmKick() {
  if (!kickTarget.value)
    return
  kickLoading.value = true
  errorMessage.value = ''
  actionSuccess.value = ''
  try {
    await emqxService.kickClient(kickTarget.value.clientid)
    actionSuccess.value = `Cliente "${kickTarget.value.clientid}" desconectado del broker.`
    kickDialog.value = false
    await fetchAll(false)
  }
  catch (err) {
    errorMessage.value = extractApiErrorMessage(err, 'No se pudo desconectar el cliente.')
  }
  finally {
    kickLoading.value = false
  }
}

// ──────────────────────────────────────────────
//  Diálogo Banear
// ──────────────────────────────────────────────
const banDialog = ref(false)
const banLoading = ref(false)
const banForm = reactive({
  as: 'clientid' as EmqxBanAs,
  who: '',
  reason: '',
  duration: '24h' as '1h' | '24h' | 'permanent',
})

function openBan(client: EmqxClient) {
  banForm.as = 'clientid'
  banForm.who = client.clientid
  banForm.reason = ''
  banForm.duration = '24h'
  banDialog.value = true
}

async function confirmBan() {
  if (!banForm.who.trim())
    return
  banLoading.value = true
  errorMessage.value = ''
  actionSuccess.value = ''

  const nowSec = Math.floor(Date.now() / 1000)
  const until
    = banForm.duration === '1h'
      ? nowSec + 3600
      : banForm.duration === '24h'
        ? nowSec + 86400
        : undefined

  try {
    await emqxService.addBanned({
      as: banForm.as,
      who: banForm.who.trim(),
      reason: banForm.reason.trim() || 'Bloqueado desde panel ROOT',
      at: nowSec,
      ...(until ? { until } : {}),
    })
    actionSuccess.value = `Bloqueo aplicado (${banForm.as}: ${banForm.who}).`
    banDialog.value = false
    await fetchAll(false)
  }
  catch (err) {
    errorMessage.value = extractApiErrorMessage(err, 'No se pudo aplicar el baneo.')
  }
  finally {
    banLoading.value = false
  }
}

async function unbanItem(item: EmqxBannedItem) {
  errorMessage.value = ''
  actionSuccess.value = ''
  try {
    await emqxService.removeBanned(item.as, item.who)
    actionSuccess.value = `Desbaneado ${item.as}: ${item.who}.`
    await fetchAll(false)
  }
  catch (err) {
    errorMessage.value = extractApiErrorMessage(err, 'No se pudo eliminar el baneo.')
  }
}

// ──────────────────────────────────────────────
//  Carga de datos
// ──────────────────────────────────────────────
async function fetchAll(showSpinner = true) {
  if (showSpinner)
    isLoading.value = true
  errorMessage.value = ''

  try {
    const [clientsRes, bannedRes] = await Promise.allSettled([
      emqxService.getClients(),
      emqxService.getBanned(),
    ])

    if (clientsRes.status === 'fulfilled') {
      clients.value = clientsRes.value.clients ?? []
    }
    else {
      throw clientsRes.reason
    }

    if (bannedRes.status === 'fulfilled') {
      bannedList.value = bannedRes.value.banned ?? []
    }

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
  await fetchAll()
}

// ──────────────────────────────────────────────
//  Ciclo de vida
// ──────────────────────────────────────────────
onMounted(async () => {
  await fetchAll()

  refreshInterval = setInterval(() => {
    fetchAll(false)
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

function formatUnixOrIso(val?: number | string): string {
  if (!val)
    return 'Permanente'
  if (typeof val === 'number') {
    const ms = val < 1e12 ? val * 1000 : val
    return formatDate(new Date(ms).toISOString())
  }
  return formatDate(val)
}
</script>

<template>
  <div class="d-flex flex-column gap-6">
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

      <VCardText v-if="actionSuccess">
        <VAlert
          type="success"
          variant="tonal"
          closable
          @click:close="actionSuccess = ''"
        >
          {{ actionSuccess }}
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

        <template #item.connected="{ item }">
          <VChip
            size="x-small"
            variant="tonal"
            :color="item.connected ? 'success' : 'secondary'"
          >
            {{ item.connected ? 'Online' : 'Offline' }}
          </VChip>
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
          {{ formatNumber(item.recv_msg) }} / {{ formatNumber(item.send_msg) }}
        </template>

        <template #item.actions="{ item }">
          <div class="d-flex justify-end gap-1">
            <VBtn
              icon
              variant="text"
              size="small"
              color="info"
              title="Ver suscripciones"
              @click="openSubscriptions(item)"
            >
              <VIcon icon="tabler-list-details" />
            </VBtn>
            <VBtn
              icon
              variant="text"
              size="small"
              color="warning"
              title="Desconectar cliente"
              @click="openKick(item)"
            >
              <VIcon icon="tabler-plug-off" />
            </VBtn>
            <VBtn
              icon
              variant="text"
              size="small"
              color="error"
              title="Banear cliente"
              @click="openBan(item)"
            >
              <VIcon icon="tabler-ban" />
            </VBtn>
          </div>
        </template>
      </VDataTable>
    </VCard>

    <!-- Lista Negra / Baneados -->
    <VCard>
      <VCardItem>
        <template #prepend>
          <VIcon
            icon="tabler-ban"
            size="28"
            color="error"
          />
        </template>
        <VCardTitle>Clientes y Usuarios Baneados</VCardTitle>
        <VCardSubtitle>Blacklist activa en el clúster EMQX</VCardSubtitle>
      </VCardItem>
      <VDivider />
      <VDataTable
        :headers="bannedHeaders"
        :items="bannedList"
        :loading="isLoading"
        items-per-page-text="Filas por página"
        no-data-text="No hay clientes ni usuarios baneados."
        hover
      >
        <template #item.as="{ item }">
          <VChip
            size="x-small"
            variant="tonal"
            color="error"
          >
            {{ item.as }}
          </VChip>
        </template>
        <template #item.until="{ item }">
          {{ formatUnixOrIso(item.until) }}
        </template>
        <template #item.actions="{ item }">
          <VBtn
            size="small"
            variant="tonal"
            color="success"
            prepend-icon="tabler-lock-open"
            @click="unbanItem(item)"
          >
            Desbanear
          </VBtn>
        </template>
      </VDataTable>
    </VCard>

    <!-- Modal Suscripciones -->
    <VDialog
      v-model="subsDialog"
      max-width="640"
    >
      <VCard>
        <VCardTitle>Suscripciones de {{ subsClient?.clientid }}</VCardTitle>
        <VDivider />
        <VCardText>
          <VProgressLinear
            v-if="subsLoading"
            indeterminate
            color="primary"
            class="mb-4"
          />
          <VAlert
            v-else-if="subsList.length === 0"
            type="info"
            variant="tonal"
          >
            Este cliente no tiene suscripciones activas.
          </VAlert>
          <VList
            v-else
            density="compact"
          >
            <VListItem
              v-for="sub in subsList"
              :key="sub.topic"
            >
              <VListItemTitle class="font-weight-medium">
                {{ sub.topic }}
              </VListItemTitle>
              <template #append>
                <VChip
                  size="x-small"
                  color="primary"
                  variant="tonal"
                >
                  QoS {{ sub.qos }}
                </VChip>
              </template>
            </VListItem>
          </VList>
        </VCardText>
        <VCardActions class="justify-end">
          <VBtn
            variant="text"
            @click="subsDialog = false"
          >
            Cerrar
          </VBtn>
        </VCardActions>
      </VCard>
    </VDialog>

    <!-- Modal Expulsar -->
    <VDialog
      v-model="kickDialog"
      max-width="460"
    >
      <VCard>
        <VCardTitle>Desconectar cliente</VCardTitle>
        <VCardText>
          ¿Seguro que deseas desconectar a <strong>{{ kickTarget?.clientid }}</strong> del broker EMQX?
        </VCardText>
        <VCardActions class="justify-end">
          <VBtn
            variant="text"
            @click="kickDialog = false"
          >
            Cancelar
          </VBtn>
          <VBtn
            color="warning"
            :loading="kickLoading"
            @click="confirmKick"
          >
            Desconectar
          </VBtn>
        </VCardActions>
      </VCard>
    </VDialog>

    <!-- Modal Banear -->
    <VDialog
      v-model="banDialog"
      max-width="500"
    >
      <VCard>
        <VCardTitle>Banear en EMQX</VCardTitle>
        <VCardText class="d-flex flex-column gap-4">
          <VSelect
            v-model="banForm.as"
            label="Bloquear por"
            :items="[
              { title: 'Client ID', value: 'clientid' },
              { title: 'Usuario MQTT', value: 'username' },
              { title: 'Dirección IP', value: 'peerhost' },
            ]"
          />
          <VTextField
            v-model="banForm.who"
            label="Identificador"
            placeholder="Ej. ESP32-ABC123"
          />
          <VSelect
            v-model="banForm.duration"
            label="Duración"
            :items="[
              { title: '1 hora', value: '1h' },
              { title: '24 horas', value: '24h' },
              { title: 'Permanente', value: 'permanent' },
            ]"
          />
          <VTextField
            v-model="banForm.reason"
            label="Motivo (opcional)"
            placeholder="Ej. Bucle de reconexión"
          />
        </VCardText>
        <VCardActions class="justify-end">
          <VBtn
            variant="text"
            @click="banDialog = false"
          >
            Cancelar
          </VBtn>
          <VBtn
            color="error"
            :loading="banLoading"
            @click="confirmBan"
          >
            Aplicar baneo
          </VBtn>
        </VCardActions>
      </VCard>
    </VDialog>
  </div>
</template>
