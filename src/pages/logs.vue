<script setup lang="ts">
import { extractApiErrorMessage } from '@/services/api'
import { logsService } from '@/services/logs.service'
import type { LogEntry, LogLevel } from '@/types/logs'

definePage({
  meta: {
    requiresRoot: true,
  },
})

const logs = ref<LogEntry[]>([])
const total = ref(0)
const isLoading = ref(true)
const errorMessage = ref('')

// Paginación server-side
const page = ref(1)
const itemsPerPage = ref(25)

// Filtros
const selectedLevel = ref<LogLevel | null>(null)
const selectedSource = ref<string | null>(null)
const search = ref('')
const dateFrom = ref('')
const dateTo = ref('')

const levelOptions: { title: string; value: LogLevel }[] = [
  { title: 'Debug', value: 'debug' },
  { title: 'Info', value: 'info' },
  { title: 'Warn', value: 'warn' },
  { title: 'Error', value: 'error' },
  { title: 'Fatal', value: 'fatal' },
]

const sourceOptions = ['auth', 'users', 'devices', 'mqtt', 'emqx', 'tasks', 'settings', 'logs', 'system']

const headers = [
  { title: 'Fecha', key: 'createdAt', sortable: false },
  { title: 'Nivel', key: 'level', sortable: false },
  { title: 'Origen', key: 'source', sortable: false },
  { title: 'Acción', key: 'action', sortable: false },
  { title: 'Usuario', key: 'username', sortable: false },
  { title: 'IP', key: 'ip', sortable: false },
  { title: 'Mensaje', key: 'message', sortable: false },
  { title: 'Detalles', key: 'details', sortable: false, align: 'end' as const },
]

// Diálogo de detalles
const detailDialog = ref(false)
const selectedLog = ref<LogEntry | null>(null)

function openDetails(log: LogEntry) {
  selectedLog.value = log
  detailDialog.value = true
}

function getLevelColor(level: LogLevel): string {
  switch (level) {
    case 'debug':
      return 'secondary'
    case 'info':
      return 'info'
    case 'warn':
      return 'warning'
    case 'error':
      return 'error'
    case 'fatal':
      return 'error'
    default:
      return 'primary'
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

async function fetchLogs() {
  isLoading.value = true
  errorMessage.value = ''

  try {
    const offset = (page.value - 1) * itemsPerPage.value
    const res = await logsService.getAll({
      limit: itemsPerPage.value,
      offset,
      level: selectedLevel.value ?? undefined,
      source: selectedSource.value ?? undefined,
      search: search.value || undefined,
      from: dateFrom.value ? new Date(dateFrom.value).toISOString() : undefined,
      to: dateTo.value ? new Date(dateTo.value).toISOString() : undefined,
    })

    logs.value = res.logs ?? []
    total.value = res.total ?? 0
  }
  catch (err) {
    errorMessage.value = extractApiErrorMessage(err, 'No se pudieron cargar los logs del sistema.')
  }
  finally {
    isLoading.value = false
  }
}

function applyFilters() {
  page.value = 1
  fetchLogs()
}

function clearFilters() {
  selectedLevel.value = null
  selectedSource.value = null
  search.value = ''
  dateFrom.value = ''
  dateTo.value = ''
  page.value = 1
  fetchLogs()
}

function onOptionsUpdate(options: { page: number; itemsPerPage: number }) {
  page.value = options.page
  itemsPerPage.value = options.itemsPerPage
  fetchLogs()
}

let searchDebounce: ReturnType<typeof setTimeout> | undefined
watch(search, () => {
  if (searchDebounce)
    clearTimeout(searchDebounce)
  searchDebounce = setTimeout(() => {
    applyFilters()
  }, 350)
})

watch([selectedLevel, selectedSource, dateFrom, dateTo], () => {
  applyFilters()
})

onUnmounted(() => {
  if (searchDebounce)
    clearTimeout(searchDebounce)
})
</script>

<template>
  <div>
    <VRow class="mb-4 align-center">
      <VCol
        cols="12"
        md="8"
      >
        <h4 class="text-h4">
          Logs del Sistema
        </h4>
        <p class="text-body-2 text-medium-emphasis mb-0">
          Registro de eventos de autenticación y actividad de la plataforma (solo ROOT).
        </p>
      </VCol>
      <VCol
        cols="12"
        md="4"
        class="d-flex justify-md-end gap-2"
      >
        <VBtn
          variant="tonal"
          color="secondary"
          prepend-icon="tabler-filter-off"
          @click="clearFilters"
        >
          Limpiar
        </VBtn>
        <VBtn
          color="primary"
          prepend-icon="tabler-refresh"
          :loading="isLoading"
          @click="fetchLogs"
        >
          Actualizar
        </VBtn>
      </VCol>
    </VRow>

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

    <!-- Filtros -->
    <VCard class="mb-4">
      <VCardText>
        <VRow>
          <VCol
            cols="12"
            sm="6"
            md="2"
          >
            <AppSelect
              v-model="selectedLevel"
              label="Nivel"
              placeholder="Todos"
              :items="levelOptions"
              item-title="title"
              item-value="value"
              clearable
            />
          </VCol>

          <VCol
            cols="12"
            sm="6"
            md="2"
          >
            <AppCombobox
              v-model="selectedSource"
              label="Origen"
              placeholder="Todos"
              :items="sourceOptions"
              clearable
            />
          </VCol>

          <VCol
            cols="12"
            sm="12"
            md="4"
          >
            <AppTextField
              v-model="search"
              label="Buscar"
              placeholder="Mensaje, usuario, acción..."
              prepend-inner-icon="tabler-search"
              clearable
            />
          </VCol>

          <VCol
            cols="12"
            sm="6"
            md="2"
          >
            <AppTextField
              v-model="dateFrom"
              label="Desde"
              type="datetime-local"
            />
          </VCol>

          <VCol
            cols="12"
            sm="6"
            md="2"
          >
            <AppTextField
              v-model="dateTo"
              label="Hasta"
              type="datetime-local"
            />
          </VCol>
        </VRow>
      </VCardText>
    </VCard>

    <!-- Tabla de Logs -->
    <VCard>
      <VDataTableServer
        v-model:page="page"
        v-model:items-per-page="itemsPerPage"
        :headers="headers"
        :items="logs"
        :items-length="total"
        :loading="isLoading"
        :items-per-page-options="[10, 25, 50, 100]"
        no-data-text="No se encontraron logs con los filtros seleccionados."
        @update:options="onOptionsUpdate"
      >
        <template #item.createdAt="{ item }">
          <span class="text-no-wrap text-body-2">
            {{ formatDate(item.createdAt) }}
          </span>
        </template>

        <template #item.level="{ item }">
          <VChip
            :color="getLevelColor(item.level)"
            size="small"
            label
            class="text-uppercase font-weight-medium"
          >
            {{ item.level }}
          </VChip>
        </template>

        <template #item.source="{ item }">
          <VChip
            size="small"
            variant="tonal"
            color="primary"
          >
            {{ item.source }}
          </VChip>
        </template>

        <template #item.action="{ item }">
          <code
            v-if="item.action"
            class="text-caption"
          >
            {{ item.action }}
          </code>
          <span
            v-else
            class="text-disabled"
          >
            —
          </span>
        </template>

        <template #item.username="{ item }">
          <span>{{ item.username || '—' }}</span>
        </template>

        <template #item.ip="{ item }">
          <span class="text-no-wrap text-body-2">{{ item.ip || '—' }}</span>
        </template>

        <template #item.message="{ item }">
          <span
            class="d-inline-block text-truncate"
            style="max-inline-size: 360px;"
            :title="item.message"
          >
            {{ item.message }}
          </span>
        </template>

        <template #item.details="{ item }">
          <VBtn
            icon
            variant="text"
            size="small"
            color="default"
            @click="openDetails(item)"
          >
            <VIcon icon="tabler-eye" />
          </VBtn>
        </template>
      </VDataTableServer>
    </VCard>

    <!-- Diálogo de detalle -->
    <VDialog
      v-model="detailDialog"
      max-width="640"
    >
      <VCard v-if="selectedLog">
        <VCardTitle class="d-flex align-center justify-space-between">
          <span>Detalle del Log</span>
          <VChip
            :color="getLevelColor(selectedLog.level)"
            size="small"
            label
            class="text-uppercase"
          >
            {{ selectedLog.level }}
          </VChip>
        </VCardTitle>

        <VDivider />

        <VCardText>
          <VRow dense>
            <VCol
              cols="12"
              sm="6"
            >
              <div class="text-caption text-medium-emphasis">
                Fecha
              </div>
              <div class="text-body-2">
                {{ formatDate(selectedLog.createdAt) }}
              </div>
            </VCol>
            <VCol
              cols="12"
              sm="6"
            >
              <div class="text-caption text-medium-emphasis">
                Origen / Acción
              </div>
              <div class="text-body-2">
                {{ selectedLog.source }} / {{ selectedLog.action || '—' }}
              </div>
            </VCol>
            <VCol
              cols="12"
              sm="6"
            >
              <div class="text-caption text-medium-emphasis">
                Usuario
              </div>
              <div class="text-body-2">
                {{ selectedLog.username || '—' }}
                <span
                  v-if="selectedLog.userId"
                  class="text-caption text-disabled"
                >
                  ({{ selectedLog.userId }})
                </span>
              </div>
            </VCol>
            <VCol
              cols="12"
              sm="6"
            >
              <div class="text-caption text-medium-emphasis">
                IP
              </div>
              <div class="text-body-2">
                {{ selectedLog.ip || '—' }}
              </div>
            </VCol>
            <VCol cols="12">
              <div class="text-caption text-medium-emphasis">
                Mensaje
              </div>
              <div class="text-body-1 mt-1">
                {{ selectedLog.message }}
              </div>
            </VCol>
            <VCol
              v-if="selectedLog.metadata"
              cols="12"
            >
              <div class="text-caption text-medium-emphasis mb-1">
                Metadata
              </div>
              <pre class="pa-3 rounded bg-var-theme-background text-caption overflow-x-auto">{{ JSON.stringify(selectedLog.metadata, null, 2) }}</pre>
            </VCol>
          </VRow>
        </VCardText>

        <VCardActions>
          <VSpacer />
          <VBtn
            variant="tonal"
            @click="detailDialog = false"
          >
            Cerrar
          </VBtn>
        </VCardActions>
      </VCard>
    </VDialog>
  </div>
</template>
