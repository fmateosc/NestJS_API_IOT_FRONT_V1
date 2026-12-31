<script setup lang="ts">
import { useAuthStore } from '@/stores/auth.store'
import { extractApiErrorMessage } from '@/services/api'
import { devicesService } from '@/services/devices.service'
import { messagesService } from '@/services/messages.service'
import type { DeviceItem } from '@/types/devices'
import type { MessageEntry } from '@/types/messages'

const authStore = useAuthStore()
const isRoot = computed(() => authStore.isRoot)

const messages = ref<MessageEntry[]>([])
const devices = ref<DeviceItem[]>([])
const total = ref(0)
const isLoading = ref(true)
const errorMessage = ref('')
const successMessage = ref('')

// Paginación server-side
const page = ref(1)
const itemsPerPage = ref(25)

// Filtros
const selectedClientId = ref<string | null>(null)
const topicFilter = ref('')
const search = ref('')
const dateFrom = ref('')
const dateTo = ref('')

// Auto-refresco
const autoRefresh = ref(false)
let refreshTimer: ReturnType<typeof setInterval> | null = null

const headers = [
  { title: 'Fecha', key: 'createdAt', sortable: false },
  { title: 'Dispositivo (Client ID)', key: 'clientid', sortable: false },
  { title: 'Tópico', key: 'topic', sortable: false },
  { title: 'QoS', key: 'qos', sortable: false },
  { title: 'Payload', key: 'payload', sortable: false },
  { title: 'Detalles', key: 'details', sortable: false, align: 'end' as const },
]

const deviceOptions = computed(() =>
  devices.value.map(d => ({
    title: `${d.deviceName} (${d.deviceSerial})`,
    value: d.deviceSerial,
  })),
)

// Diálogo de detalles
const detailDialog = ref(false)
const selectedMessage = ref<MessageEntry | null>(null)

function openDetails(entry: MessageEntry) {
  selectedMessage.value = entry
  detailDialog.value = true
}

// Diálogo de purga (solo ROOT)
const purgeDialog = ref(false)
const purgeDays = ref(30)
const isPurging = ref(false)

function getQosColor(qos: number): string {
  switch (qos) {
    case 0:
      return 'secondary'
    case 1:
      return 'info'
    case 2:
      return 'primary'
    default:
      return 'secondary'
  }
}

function formatDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime()))
    return iso

  return d.toLocaleString('es-ES', {
    dateStyle: 'short',
    timeStyle: 'medium',
  })
}

function formatPayloadPreview(payload: Record<string, any> | null | undefined): string {
  if (!payload)
    return '—'
  try {
    const raw = JSON.stringify(payload)

    return raw.length > 90 ? `${raw.slice(0, 90)}…` : raw
  }
  catch {
    return String(payload)
  }
}

async function fetchDevices() {
  try {
    const res = await devicesService.getAll({ limit: 1000, offset: 0 })
    devices.value = res.devices ?? []
  }
  catch {
    devices.value = []
  }
}

async function fetchMessages() {
  isLoading.value = true
  errorMessage.value = ''

  try {
    const offset = (page.value - 1) * itemsPerPage.value
    const res = await messagesService.getAll({
      limit: itemsPerPage.value,
      offset,
      clientid: selectedClientId.value ?? undefined,
      topic: topicFilter.value || undefined,
      search: search.value || undefined,
      from: dateFrom.value ? new Date(dateFrom.value).toISOString() : undefined,
      to: dateTo.value ? new Date(dateTo.value).toISOString() : undefined,
    })

    messages.value = res.messages ?? []
    total.value = res.total ?? 0
  }
  catch (err) {
    errorMessage.value = extractApiErrorMessage(err, 'No se pudo cargar el historial de mensajes MQTT.')
  }
  finally {
    isLoading.value = false
  }
}

function applyFilters() {
  page.value = 1
  fetchMessages()
}

function clearFilters() {
  selectedClientId.value = null
  topicFilter.value = ''
  search.value = ''
  dateFrom.value = ''
  dateTo.value = ''
  page.value = 1
  fetchMessages()
}

function onOptionsUpdate(options: { page: number; itemsPerPage: number }) {
  page.value = options.page
  itemsPerPage.value = options.itemsPerPage
  fetchMessages()
}

async function executePurge() {
  if (!isRoot.value)
    return
  isPurging.value = true
  errorMessage.value = ''
  successMessage.value = ''

  try {
    const res = await messagesService.purge(purgeDays.value)
    purgeDialog.value = false
    successMessage.value = `Purga completada: ${res.deleted} mensaje(s) eliminado(s).`
    page.value = 1
    await fetchMessages()
  }
  catch (err) {
    errorMessage.value = extractApiErrorMessage(err, 'No se pudo purgar el historial de mensajes.')
  }
  finally {
    isPurging.value = false
  }
}

watch(autoRefresh, (enabled) => {
  if (refreshTimer) {
    clearInterval(refreshTimer)
    refreshTimer = null
  }
  if (enabled) {
    refreshTimer = setInterval(() => {
      if (!isLoading.value)
        fetchMessages()
    }, 10000)
  }
})

onMounted(() => {
  fetchDevices()
})

onUnmounted(() => {
  if (refreshTimer)
    clearInterval(refreshTimer)
})
</script>

<template>
  <div>
    <VCard>
      <VCardTitle class="d-flex flex-wrap align-center justify-space-between gap-4 pa-6 pb-4">
        <div>
          <h4 class="text-h4">
            Mensajes MQTT
          </h4>
          <p class="text-body-2 text-medium-emphasis mb-0">
            {{ isRoot ? 'Histórico global de telemetría recibida desde el broker EMQX' : 'Histórico de telemetría recibida de tus dispositivos' }}
          </p>
        </div>

        <div class="d-flex flex-wrap align-center gap-3">
          <VSwitch
            v-model="autoRefresh"
            label="Auto-refrescar (10s)"
            color="primary"
            density="compact"
            hide-details
          />

          <VBtn
            variant="tonal"
            color="primary"
            prepend-icon="tabler-refresh"
            :loading="isLoading"
            @click="fetchMessages"
          >
            Actualizar
          </VBtn>

          <VBtn
            v-if="isRoot"
            variant="tonal"
            color="error"
            prepend-icon="tabler-trash"
            @click="purgeDialog = true"
          >
            Purgar
          </VBtn>
        </div>
      </VCardTitle>

      <VDivider />

      <VCardText class="pa-6 pb-2">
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

        <VRow dense>
          <VCol
            cols="12"
            sm="6"
            md="3"
          >
            <VAutocomplete
              v-model="selectedClientId"
              :items="deviceOptions"
              item-title="title"
              item-value="value"
              label="Dispositivo (Client ID)"
              clearable
              density="compact"
              @update:model-value="applyFilters"
            />
          </VCol>

          <VCol
            cols="12"
            sm="6"
            md="2"
          >
            <VTextField
              v-model="topicFilter"
              label="Tópico"
              placeholder="Ej. /device"
              clearable
              density="compact"
              @keyup.enter="applyFilters"
              @click:clear="applyFilters"
            />
          </VCol>

          <VCol
            cols="12"
            sm="6"
            md="3"
          >
            <VTextField
              v-model="search"
              label="Buscar"
              placeholder="Payload, tópico, clientid, usuario…"
              prepend-inner-icon="tabler-search"
              clearable
              density="compact"
              @keyup.enter="applyFilters"
              @click:clear="applyFilters"
            />
          </VCol>

          <VCol
            cols="12"
            sm="6"
            md="2"
          >
            <VTextField
              v-model="dateFrom"
              label="Desde"
              type="datetime-local"
              density="compact"
              @change="applyFilters"
            />
          </VCol>

          <VCol
            cols="12"
            sm="6"
            md="2"
          >
            <VTextField
              v-model="dateTo"
              label="Hasta"
              type="datetime-local"
              density="compact"
              @change="applyFilters"
            />
          </VCol>
        </VRow>

        <div class="d-flex justify-end gap-2 mt-2">
          <VBtn
            size="small"
            variant="text"
            color="secondary"
            @click="clearFilters"
          >
            Limpiar filtros
          </VBtn>
          <VBtn
            size="small"
            color="primary"
            @click="applyFilters"
          >
            Filtrar
          </VBtn>
        </div>
      </VCardText>

      <VDataTableServer
        v-model:page="page"
        v-model:items-per-page="itemsPerPage"
        :headers="headers"
        :items="messages"
        :items-length="total"
        :loading="isLoading"
        :items-per-page-options="[10, 25, 50, 100]"
        no-data-text="No se encontraron mensajes MQTT con los filtros actuales."
        hover
        @update:options="onOptionsUpdate"
      >
        <template #item.createdAt="{ item }">
          <span class="text-no-wrap text-body-2">{{ formatDate(item.createdAt) }}</span>
        </template>

        <template #item.clientid="{ item }">
          <code class="text-body-2 font-weight-medium">{{ item.clientid }}</code>
        </template>

        <template #item.topic="{ item }">
          <code class="text-body-2">{{ item.topic }}</code>
        </template>

        <template #item.qos="{ item }">
          <VChip
            :color="getQosColor(item.qos)"
            size="small"
            label
          >
            QoS {{ item.qos }}
          </VChip>
        </template>

        <template #item.payload="{ item }">
          <span class="text-body-2 font-monospace text-medium-emphasis">
            {{ formatPayloadPreview(item.payload) }}
          </span>
        </template>

        <template #item.details="{ item }">
          <VBtn
            icon="tabler-eye"
            size="small"
            variant="text"
            color="primary"
            @click="openDetails(item)"
          />
        </template>
      </VDataTableServer>
    </VCard>

    <!-- Diálogo de detalles del mensaje -->
    <VDialog
      v-model="detailDialog"
      max-width="680"
    >
      <VCard v-if="selectedMessage">
        <VCardTitle class="d-flex align-center justify-space-between pa-5">
          <span>Detalle del Mensaje MQTT</span>
          <VBtn
            icon="tabler-x"
            variant="text"
            size="small"
            @click="detailDialog = false"
          />
        </VCardTitle>
        <VDivider />
        <VCardText class="pa-5">
          <VRow dense>
            <VCol cols="6">
              <div class="text-caption text-medium-emphasis">
                Fecha
              </div>
              <div class="text-body-2 mb-3">
                {{ formatDate(selectedMessage.createdAt) }}
              </div>
            </VCol>
            <VCol cols="6">
              <div class="text-caption text-medium-emphasis">
                Dispositivo (Client ID)
              </div>
              <div class="text-body-2 mb-3">
                <code>{{ selectedMessage.clientid }}</code>
              </div>
            </VCol>
            <VCol cols="12">
              <div class="text-caption text-medium-emphasis">
                Tópico
              </div>
              <div class="text-body-2 mb-3">
                <code>{{ selectedMessage.topic }}</code>
              </div>
            </VCol>
            <VCol cols="4">
              <div class="text-caption text-medium-emphasis">
                QoS
              </div>
              <VChip
                :color="getQosColor(selectedMessage.qos)"
                size="x-small"
                label
                class="mb-3"
              >
                QoS {{ selectedMessage.qos }}
              </VChip>
            </VCol>
            <VCol cols="4">
              <div class="text-caption text-medium-emphasis">
                Usuario MQTT
              </div>
              <div class="text-body-2 mb-3">
                {{ selectedMessage.username || '—' }}
              </div>
            </VCol>
            <VCol cols="4">
              <div class="text-caption text-medium-emphasis">
                Evento EMQX
              </div>
              <div class="text-body-2 mb-3">
                {{ selectedMessage.event || '—' }}
              </div>
            </VCol>
            <VCol cols="12">
              <div class="text-caption text-medium-emphasis">
                ID Mensaje EMQX
              </div>
              <div class="text-body-2 mb-3">
                <code>{{ selectedMessage.id_message }}</code>
              </div>
            </VCol>
            <VCol cols="12">
              <div class="text-caption text-medium-emphasis mb-1">
                Payload (JSON)
              </div>
              <pre class="pa-3 rounded bg-var-theme-background text-body-2 overflow-auto" style="max-block-size: 320px;">{{ JSON.stringify(selectedMessage.payload, null, 2) }}</pre>
            </VCol>
          </VRow>
        </VCardText>
      </VCard>
    </VDialog>

    <!-- Diálogo de purga (solo ROOT) -->
    <VDialog
      v-model="purgeDialog"
      max-width="440"
    >
      <VCard>
        <VCardTitle class="pa-5">
          Purgar mensajes antiguos
        </VCardTitle>
        <VDivider />
        <VCardText class="pa-5">
          <p class="text-body-2 mb-4">
            Se eliminarán de la base de datos todos los mensajes MQTT con más días de antigüedad que los indicados. Esta acción no se puede deshacer.
          </p>
          <VTextField
            v-model.number="purgeDays"
            label="Antigüedad mínima (días)"
            type="number"
            min="1"
            density="compact"
          />
        </VCardText>
        <VCardActions class="pa-4 pt-0 justify-end">
          <VBtn
            variant="text"
            color="secondary"
            :disabled="isPurging"
            @click="purgeDialog = false"
          >
            Cancelar
          </VBtn>
          <VBtn
            color="error"
            :loading="isPurging"
            @click="executePurge"
          >
            Purgar mensajes
          </VBtn>
        </VCardActions>
      </VCard>
    </VDialog>
  </div>
</template>
