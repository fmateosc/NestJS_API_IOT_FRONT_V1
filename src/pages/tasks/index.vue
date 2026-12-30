<script setup lang="ts">
import { extractApiErrorMessage } from '@/services/api'
import { devicesService } from '@/services/devices.service'
import { tasksService } from '@/services/tasks.service'
import type { DeviceItem } from '@/types/devices'
import type { CreateTaskPayload, TaskItem } from '@/types/task'

// ──────────────────────────────────────────────
//  Catálogo de días y zonas horarias
// ──────────────────────────────────────────────
const DAY_OPTIONS = [
  { title: 'Todos los días', value: 'all', short: 'Todos' },
  { title: 'Lunes', value: 'monday', short: 'Lun' },
  { title: 'Martes', value: 'tuesday', short: 'Mar' },
  { title: 'Miércoles', value: 'wednesday', short: 'Mié' },
  { title: 'Jueves', value: 'thursday', short: 'Jue' },
  { title: 'Viernes', value: 'friday', short: 'Vie' },
  { title: 'Sábado', value: 'saturday', short: 'Sáb' },
  { title: 'Domingo', value: 'sunday', short: 'Dom' },
]

const DAY_LABELS: Record<string, string> = {
  all: 'Todos',
  monday: 'Lun',
  tuesday: 'Mar',
  wednesday: 'Mié',
  thursday: 'Jue',
  friday: 'Vie',
  saturday: 'Sáb',
  sunday: 'Dom',
}

const TIMEZONE_OPTIONS = [
  'America/La_Paz',
  'America/Guayaquil',
  'America/Lima',
  'America/Bogota',
  'America/Santiago',
  'America/Argentina/Buenos_Aires',
  'America/Mexico_City',
  'America/New_York',
  'Europe/Madrid',
  'UTC',
]

function getDefaultTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/La_Paz'
  }
  catch {
    return 'America/La_Paz'
  }
}

// ──────────────────────────────────────────────
//  Estado de listado
// ──────────────────────────────────────────────
const tasks = ref<TaskItem[]>([])
const devices = ref<DeviceItem[]>([])
const isLoading = ref(true)
const errorMessage = ref('')
const successMessage = ref('')
const search = ref('')
const togglingId = ref<string | null>(null)

const headers = [
  { title: 'Nombre de la Tarea', key: 'name', sortable: true },
  { title: 'Estado', key: 'status', sortable: true },
  { title: 'Habilitada', key: 'enabled', sortable: false },
  { title: 'Días Programados', key: 'days', sortable: false },
  { title: 'Hora', key: 'time', sortable: true },
  { title: 'Tópico MQTT', key: 'topic', sortable: true },
  { title: 'Comando', key: 'command', sortable: false },
  { title: 'Creado el', key: 'createdAt', sortable: true },
  { title: 'Actualizado el', key: 'updatedAt', sortable: true },
  { title: 'Acciones', key: 'actions', sortable: false, align: 'end' as const },
]

const topicSuggestions = computed(() =>
  devices.value.map(d => ({
    title: `${d.deviceName} (${d.deviceType.toLowerCase()}/${d.deviceSerial}/command)`,
    value: `${d.deviceType.toLowerCase()}/${d.deviceSerial}/command`,
  })),
)

async function fetchTasks() {
  isLoading.value = true
  errorMessage.value = ''
  try {
    const res = await tasksService.getAll({
      limit: 1000,
      offset: 0,
    })

    tasks.value = res.tasks ?? []
  }
  catch (err) {
    errorMessage.value = extractApiErrorMessage(err, 'No se pudo cargar la lista de tareas programadas.')
  }
  finally {
    isLoading.value = false
  }
}

async function fetchDevicesForTopics() {
  try {
    const res = await devicesService.getAll({ limit: 1000, offset: 0 })
    devices.value = res.devices ?? []
  }
  catch {
    devices.value = []
  }
}

onMounted(() => {
  fetchTasks()
  fetchDevicesForTopics()
})

// ──────────────────────────────────────────────
//  Formato de celdas
// ──────────────────────────────────────────────
function formatDays(days: string[] | undefined): string {
  if (!days || days.length === 0)
    return '—'
  if (days.includes('all'))
    return 'Todos los días'

  return days.map(d => DAY_LABELS[d.toLowerCase()] || d).join(', ')
}

function formatDate(iso?: string | null): string {
  if (!iso)
    return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime()))
    return iso

  return date.toLocaleString('es-ES', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatCommand(command?: Record<string, any> | null): string {
  if (!command || Object.keys(command).length === 0)
    return '—'

  return JSON.stringify(command)
}

// ──────────────────────────────────────────────
//  Cambio rápido de estado (Habilitada)
// ──────────────────────────────────────────────
async function toggleTaskStatus(task: TaskItem) {
  togglingId.value = task.id
  errorMessage.value = ''
  successMessage.value = ''
  const nextStatus = !task.status
  try {
    const res = await tasksService.update(task.id, { status: nextStatus })
    task.status = res.task?.status ?? nextStatus
    successMessage.value = `Tarea "${task.name}" ${task.status ? 'habilitada' : 'deshabilitada'}.`
  }
  catch (err) {
    errorMessage.value = extractApiErrorMessage(err, 'No se pudo actualizar el estado de la tarea.')
  }
  finally {
    togglingId.value = null
  }
}

// ──────────────────────────────────────────────
//  Crear / Editar Tarea
// ──────────────────────────────────────────────
const formDialog = ref(false)
const formSaving = ref(false)
const formError = ref('')
const editingId = ref<string | null>(null)

const form = reactive({
  name: '',
  status: true,
  days: ['all'] as string[],
  time: '08:00',
  timeZone: getDefaultTimeZone(),
  topic: '',
  commandJson: '{\n  "protocol": "API",\n  "output": "RELAY1",\n  "value": true\n}',
})

function handleDaysChange(selected: string[]) {
  if (selected.length > 1 && selected[selected.length - 1] === 'all') {
    form.days = ['all']
  }
  else if (selected.length > 1 && selected.includes('all')) {
    form.days = selected.filter(d => d !== 'all')
  }
}

function openCreate() {
  editingId.value = null
  formError.value = ''
  form.name = ''
  form.status = true
  form.days = ['all']
  form.time = '08:00'
  form.timeZone = getDefaultTimeZone()
  form.topic = ''
  form.commandJson = '{\n  "protocol": "API",\n  "output": "RELAY1",\n  "value": true\n}'
  formDialog.value = true
}

function openEdit(task: TaskItem) {
  editingId.value = task.id
  formError.value = ''
  form.name = task.name
  form.status = task.status
  form.days = task.days?.length ? [...task.days] : ['all']
  form.time = task.time || '08:00'
  form.timeZone = task.timeZone || getDefaultTimeZone()
  form.topic = task.topic || ''
  form.commandJson = task.command
    ? JSON.stringify(task.command, null, 2)
    : '{\n  "protocol": "API",\n  "output": "RELAY1",\n  "value": true\n}'
  formDialog.value = true
}

function selectTopicSuggestion(topicValue: string) {
  form.topic = topicValue
}

async function submitForm() {
  formError.value = ''
  if (!form.name.trim()) {
    formError.value = 'El nombre de la tarea es obligatorio.'

    return
  }
  if (!form.days.length) {
    formError.value = 'Debes seleccionar al menos un día programado.'

    return
  }
  if (!/^\d{2}:\d{2}$/.test(form.time)) {
    formError.value = 'La hora debe tener el formato HH:mm (24 horas).'

    return
  }
  if (!form.topic.trim()) {
    formError.value = 'El tópico MQTT es obligatorio.'

    return
  }

  let parsedCommand: Record<string, any> | undefined
  if (form.commandJson.trim()) {
    try {
      const parsed = JSON.parse(form.commandJson)
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        formError.value = 'El comando debe ser un objeto JSON válido.'

        return
      }
      parsedCommand = parsed
    }
    catch {
      formError.value = 'El comando JSON tiene un formato inválido.'

      return
    }
  }

  const payload: CreateTaskPayload = {
    name: form.name.trim(),
    status: form.status,
    days: form.days,
    time: form.time,
    timeZone: form.timeZone || getDefaultTimeZone(),
    topic: form.topic.trim(),
    ...(parsedCommand ? { command: parsedCommand } : {}),
  }

  formSaving.value = true
  errorMessage.value = ''
  successMessage.value = ''
  try {
    if (editingId.value) {
      const res = await tasksService.update(editingId.value, payload)
      successMessage.value = res.message || `Tarea "${payload.name}" actualizada correctamente.`
    }
    else {
      const res = await tasksService.create(payload)
      successMessage.value = res.message || `Tarea "${payload.name}" registrada correctamente.`
    }
    formDialog.value = false
    await fetchTasks()
  }
  catch (err) {
    formError.value = extractApiErrorMessage(err, 'No se pudo guardar la tarea.')
  }
  finally {
    formSaving.value = false
  }
}

// ──────────────────────────────────────────────
//  Eliminar Tarea
// ──────────────────────────────────────────────
const deleteDialog = ref(false)
const deletingTask = ref<TaskItem | null>(null)
const deleteLoading = ref(false)

function openDelete(task: TaskItem) {
  deletingTask.value = task
  deleteDialog.value = true
}

async function confirmDelete() {
  if (!deletingTask.value)
    return
  deleteLoading.value = true
  errorMessage.value = ''
  successMessage.value = ''
  try {
    const res = await tasksService.remove(deletingTask.value.id)
    successMessage.value = res.message || `Tarea "${deletingTask.value.name}" eliminada.`
    deleteDialog.value = false
    await fetchTasks()
  }
  catch (err) {
    errorMessage.value = extractApiErrorMessage(err, 'No se pudo eliminar la tarea.')
  }
  finally {
    deleteLoading.value = false
  }
}
</script>

<template>
  <div>
    <!-- Banner superior -->
    <VCard
      class="tasks-banner mb-6"
      elevation="0"
    >
      <VCardText class="d-flex justify-space-between align-center py-5 px-6">
        <div>
          <h2 class="text-h4 font-weight-semibold text-high-emphasis mb-1">
            Tareas Programadas
          </h2>
          <div class="d-flex align-center gap-2 text-body-2">
            <RouterLink
              to="/"
              class="text-high-emphasis text-decoration-none font-weight-medium"
            >
              Panel de Control
            </RouterLink>
            <span class="text-disabled">•</span>
            <span class="text-disabled">Tareas Programadas</span>
          </div>
        </div>

        <div class="d-none d-sm-flex align-center">
          <VAvatar
            color="primary"
            variant="tonal"
            size="64"
            rounded="lg"
          >
            <VIcon
              icon="tabler-cpu-2"
              size="36"
            />
          </VAvatar>
        </div>
      </VCardText>
    </VCard>

    <!-- Tarjeta principal: Tareas Registradas -->
    <VCard>
      <VCardItem>
        <VCardTitle class="text-h5 font-weight-semibold">
          Tareas Registradas
        </VCardTitle>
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

      <VCardText class="d-flex flex-wrap justify-space-between align-center gap-4">
        <div style="max-inline-size: 320px; inline-size: 100%;">
          <VTextField
            v-model="search"
            density="compact"
            variant="outlined"
            placeholder="Buscar"
            append-inner-icon="tabler-search"
            clearable
            hide-details
          />
        </div>

        <div class="d-flex align-center gap-3">
          <VBtn
            color="primary"
            prepend-icon="tabler-plus"
            @click="openCreate"
          >
            Registrar Tarea
          </VBtn>
        </div>
      </VCardText>

      <VDataTable
        :headers="headers"
        :items="tasks"
        :search="search"
        :loading="isLoading"
        :sort-by="[{ key: 'createdAt', order: 'asc' }]"
        items-per-page-text="Elementos por página:"
        no-data-text="No hay datos disponibles"
        loading-text="Cargando tareas..."
        hover
      >
        <template #item.name="{ item }">
          <span class="font-weight-medium text-high-emphasis">
            {{ item.name }}
          </span>
        </template>

        <template #item.status="{ item }">
          <VChip
            size="small"
            variant="tonal"
            :color="item.status ? 'success' : 'secondary'"
          >
            {{ item.status ? 'Activa' : 'Inactiva' }}
          </VChip>
        </template>

        <template #item.enabled="{ item }">
          <VSwitch
            :model-value="item.status"
            color="primary"
            density="compact"
            hide-details
            :loading="togglingId === item.id"
            :disabled="togglingId === item.id"
            @update:model-value="toggleTaskStatus(item)"
          />
        </template>

        <template #item.days="{ item }">
          <span class="text-body-2">
            {{ formatDays(item.days) }}
          </span>
        </template>

        <template #item.time="{ item }">
          <VChip
            size="small"
            variant="outlined"
            color="primary"
          >
            {{ item.time }}
          </VChip>
        </template>

        <template #item.topic="{ item }">
          <code class="text-caption">{{ item.topic }}</code>
        </template>

        <template #item.command="{ item }">
          <code class="text-caption">{{ formatCommand(item.command) }}</code>
        </template>

        <template #item.createdAt="{ item }">
          <span class="text-body-2 text-medium-emphasis">
            {{ formatDate(item.createdAt) }}
          </span>
        </template>

        <template #item.updatedAt="{ item }">
          <span class="text-body-2 text-medium-emphasis">
            {{ formatDate(item.updatedAt) }}
          </span>
        </template>

        <template #item.actions="{ item }">
          <div class="d-flex justify-end gap-1">
            <VBtn
              icon
              size="small"
              variant="text"
              color="primary"
              title="Editar tarea"
              @click="openEdit(item)"
            >
              <VIcon icon="tabler-edit" />
            </VBtn>
            <VBtn
              icon
              size="small"
              variant="text"
              color="error"
              title="Eliminar tarea"
              @click="openDelete(item)"
            >
              <VIcon icon="tabler-trash" />
            </VBtn>
          </div>
        </template>
      </VDataTable>
    </VCard>

    <!-- Diálogo Crear / Editar Tarea -->
    <VDialog
      v-model="formDialog"
      max-width="640"
      persistent
    >
      <VCard>
        <VCardTitle class="d-flex justify-space-between align-center pt-5 px-6">
          <span class="text-h5">
            {{ editingId ? 'Editar Tarea Programada' : 'Registrar Tarea' }}
          </span>
          <VBtn
            icon
            variant="text"
            size="small"
            @click="formDialog = false"
          >
            <VIcon icon="tabler-x" />
          </VBtn>
        </VCardTitle>

        <VDivider />

        <VCardText class="pa-6">
          <VAlert
            v-if="formError"
            type="error"
            variant="tonal"
            class="mb-4"
            closable
            @click:close="formError = ''"
          >
            {{ formError }}
          </VAlert>

          <VRow>
            <VCol
              cols="12"
              sm="8"
            >
              <VTextField
                v-model="form.name"
                label="Nombre de la Tarea"
                placeholder="Ej. Encender Riego Jardín"
                variant="outlined"
                density="compact"
              />
            </VCol>

            <VCol
              cols="12"
              sm="4"
              class="d-flex align-center"
            >
              <VSwitch
                v-model="form.status"
                label="Habilitada"
                color="primary"
                hide-details
              />
            </VCol>

            <VCol
              cols="12"
              sm="6"
            >
              <VSelect
                v-model="form.days"
                label="Días Programados"
                :items="DAY_OPTIONS"
                item-title="title"
                item-value="value"
                multiple
                chips
                closable-chips
                variant="outlined"
                density="compact"
                @update:model-value="handleDaysChange"
              />
            </VCol>

            <VCol
              cols="12"
              sm="3"
            >
              <VTextField
                v-model="form.time"
                label="Hora (24h)"
                type="time"
                variant="outlined"
                density="compact"
              />
            </VCol>

            <VCol
              cols="12"
              sm="3"
            >
              <VCombobox
                v-model="form.timeZone"
                label="Zona Horaria"
                :items="TIMEZONE_OPTIONS"
                variant="outlined"
                density="compact"
              />
            </VCol>

            <VCol cols="12">
              <VTextField
                v-model="form.topic"
                label="Tópico MQTT"
                placeholder="Ej. esp32/ESP32DC15B80C703E/command"
                variant="outlined"
                density="compact"
                hint="El servidor aislará el tópico bajo tu usuario automáticamente."
                persistent-hint
              />
              <div
                v-if="topicSuggestions.length"
                class="d-flex flex-wrap gap-2 mt-2"
              >
                <span class="text-caption text-disabled align-self-center">
                  Dispositivos:
                </span>
                <VChip
                  v-for="s in topicSuggestions"
                  :key="s.value"
                  size="x-small"
                  variant="tonal"
                  color="primary"
                  class="cursor-pointer"
                  @click="selectTopicSuggestion(s.value)"
                >
                  {{ s.title }}
                </VChip>
              </div>
            </VCol>

            <VCol cols="12">
              <VTextarea
                v-model="form.commandJson"
                label="Comando (JSON)"
                rows="4"
                variant="outlined"
                density="compact"
                placeholder='{ "protocol": "API", "output": "RELAY1", "value": true }'
              />
            </VCol>
          </VRow>
        </VCardText>

        <VDivider />

        <VCardActions class="pa-4 justify-end gap-2">
          <VBtn
            variant="tonal"
            color="secondary"
            :disabled="formSaving"
            @click="formDialog = false"
          >
            Cancelar
          </VBtn>
          <VBtn
            color="primary"
            :loading="formSaving"
            @click="submitForm"
          >
            {{ editingId ? 'Guardar cambios' : 'Registrar Tarea' }}
          </VBtn>
        </VCardActions>
      </VCard>
    </VDialog>

    <!-- Diálogo Eliminar Tarea -->
    <VDialog
      v-model="deleteDialog"
      max-width="440"
    >
      <VCard>
        <VCardTitle class="pt-5 px-6">
          Eliminar Tarea Programada
        </VCardTitle>
        <VCardText class="px-6">
          ¿Estás seguro de eliminar la tarea
          <strong>{{ deletingTask?.name }}</strong>? Esta acción detendrá su ejecución programada.
        </VCardText>
        <VCardActions class="pa-4 justify-end gap-2">
          <VBtn
            variant="tonal"
            color="secondary"
            :disabled="deleteLoading"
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
  </div>
</template>

<style scoped>
.tasks-banner {
  background-color: rgba(var(--v-theme-info), 0.12);
  border-radius: 10px;
}
</style>
