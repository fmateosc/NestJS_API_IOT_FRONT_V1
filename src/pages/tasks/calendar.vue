<script setup lang="ts">
import FullCalendar from '@fullcalendar/vue3'
import dayGridPlugin from '@fullcalendar/daygrid'
import timeGridPlugin from '@fullcalendar/timegrid'
import interactionPlugin from '@fullcalendar/interaction'
import esLocale from '@fullcalendar/core/locales/es'
import type { CalendarOptions, EventClickArg, EventInput } from '@fullcalendar/core'
import { extractApiErrorMessage } from '@/services/api'
import { tasksService } from '@/services/tasks.service'
import type { TaskItem } from '@/types/task'

const DAY_TO_FULLCALENDAR: Record<string, number> = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
}

const DAY_LABELS: Record<string, string> = {
  all: 'Todos los días',
  monday: 'Lunes',
  tuesday: 'Martes',
  wednesday: 'Miércoles',
  thursday: 'Jueves',
  friday: 'Viernes',
  saturday: 'Sábado',
  sunday: 'Domingo',
}

const tasks = ref<TaskItem[]>([])
const isLoading = ref(true)
const errorMessage = ref('')

// Diálogo de detalle al hacer clic en un evento
const detailDialog = ref(false)
const selectedTask = ref<TaskItem | null>(null)

function mapDaysToNumbers(days: string[] | undefined): number[] {
  if (!days || days.length === 0)
    return []
  if (days.includes('all'))
    return [0, 1, 2, 3, 4, 5, 6]

  return days
    .map(d => DAY_TO_FULLCALENDAR[d.toLowerCase()])
    .filter((n): n is number => n !== undefined)
}

function formatDays(days: string[] | undefined): string {
  if (!days || days.length === 0)
    return '—'
  if (days.includes('all'))
    return 'Todos los días'

  return days.map(d => DAY_LABELS[d.toLowerCase()] || d).join(', ')
}

const calendarEvents = computed<EventInput[]>(() =>
  tasks.value.map((task) => {
    const daysOfWeek = mapDaysToNumbers(task.days)
    const startTime = task.time?.length === 5 ? `${task.time}:00` : (task.time || '00:00:00')

    return {
      id: task.id,
      title: task.name,
      daysOfWeek,
      startTime,
      allDay: false,
      backgroundColor: task.status ? 'rgb(var(--v-theme-primary))' : 'rgb(var(--v-theme-secondary))',
      borderColor: task.status ? 'rgb(var(--v-theme-primary))' : 'rgb(var(--v-theme-secondary))',
      textColor: '#ffffff',
      extendedProps: {
        task,
      },
    }
  }),
)

function handleEventClick(info: EventClickArg) {
  const task = info.event.extendedProps?.task as TaskItem | undefined
  if (!task)
    return
  selectedTask.value = task
  detailDialog.value = true
}

const calendarOptions = computed<CalendarOptions>(() => ({
  plugins: [dayGridPlugin, timeGridPlugin, interactionPlugin],
  initialView: 'dayGridMonth',
  locale: esLocale,
  firstDay: 1,
  height: 'auto',
  headerToolbar: {
    left: 'prev,next today',
    center: 'title',
    right: 'dayGridMonth,timeGridWeek,timeGridDay',
  },
  buttonText: {
    today: 'Hoy',
    month: 'Mes',
    week: 'Semana',
    day: 'Día',
  },
  eventTimeFormat: {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  },
  events: calendarEvents.value,
  eventClick: handleEventClick,
}))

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
    errorMessage.value = extractApiErrorMessage(err, 'No se pudieron cargar las tareas en el calendario.')
  }
  finally {
    isLoading.value = false
  }
}

onMounted(fetchTasks)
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
            Calendario
          </h2>
          <div class="d-flex align-center gap-2 text-body-2">
            <RouterLink
              to="/"
              class="text-high-emphasis text-decoration-none font-weight-medium"
            >
              Panel de Control
            </RouterLink>
            <span class="text-disabled">•</span>
            <RouterLink
              to="/tasks"
              class="text-high-emphasis text-decoration-none font-weight-medium"
            >
              Tareas Programadas
            </RouterLink>
            <span class="text-disabled">•</span>
            <span class="text-disabled">Calendario</span>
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

    <!-- Tarjeta principal: Calendario completo -->
    <VCard>
      <VCardItem class="d-flex justify-space-between align-center">
        <VCardTitle class="text-h5 font-weight-semibold">
          Calendario completo
        </VCardTitle>

        <template #append>
          <div class="d-flex align-center gap-3">
            <VBtn
              variant="tonal"
              size="small"
              prepend-icon="tabler-refresh"
              :loading="isLoading"
              @click="fetchTasks"
            >
              Actualizar
            </VBtn>
            <VBtn
              color="primary"
              size="small"
              prepend-icon="tabler-plus"
              :to="{ name: 'tasks' }"
            >
              Registrar Tarea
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

      <VCardText class="pa-6">
        <div class="calendar-wrapper">
          <FullCalendar :options="calendarOptions" />
        </div>
      </VCardText>
    </VCard>

    <!-- Diálogo de detalle de tarea -->
    <VDialog
      v-model="detailDialog"
      max-width="500"
    >
      <VCard v-if="selectedTask">
        <VCardTitle class="d-flex justify-space-between align-center pt-5 px-6">
          <span class="text-h5">{{ selectedTask.name }}</span>
          <VChip
            size="small"
            variant="tonal"
            :color="selectedTask.status ? 'success' : 'secondary'"
          >
            {{ selectedTask.status ? 'Activa' : 'Inactiva' }}
          </VChip>
        </VCardTitle>

        <VDivider />

        <VCardText class="pa-6">
          <VList
            density="compact"
            lines="two"
          >
            <VListItem>
              <VListItemTitle class="font-weight-medium">
                Hora programada
              </VListItemTitle>
              <VListItemSubtitle>{{ selectedTask.time }} ({{ selectedTask.timeZone || 'Local' }})</VListItemSubtitle>
            </VListItem>
            <VListItem>
              <VListItemTitle class="font-weight-medium">
                Días programados
              </VListItemTitle>
              <VListItemSubtitle>{{ formatDays(selectedTask.days) }}</VListItemSubtitle>
            </VListItem>
            <VListItem>
              <VListItemTitle class="font-weight-medium">
                Tópico MQTT
              </VListItemTitle>
              <VListItemSubtitle>
                <code>{{ selectedTask.topic }}</code>
              </VListItemSubtitle>
            </VListItem>
            <VListItem v-if="selectedTask.command">
              <VListItemTitle class="font-weight-medium">
                Comando
              </VListItemTitle>
              <VListItemSubtitle>
                <code>{{ JSON.stringify(selectedTask.command) }}</code>
              </VListItemSubtitle>
            </VListItem>
          </VList>
        </VCardText>

        <VDivider />

        <VCardActions class="pa-4 justify-end gap-2">
          <VBtn
            variant="tonal"
            color="secondary"
            @click="detailDialog = false"
          >
            Cerrar
          </VBtn>
          <VBtn
            color="primary"
            :to="{ name: 'tasks' }"
          >
            Gestionar Tareas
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

.calendar-wrapper :deep(.fc) {
  font-family: inherit;
}

.calendar-wrapper :deep(.fc-toolbar-title) {
  font-size: 1.25rem;
  font-weight: 600;
  text-transform: lowercase;
}

.calendar-wrapper :deep(.fc-button-primary) {
  background-color: rgb(var(--v-theme-primary));
  border-color: rgb(var(--v-theme-primary));
  text-transform: capitalize;
}

.calendar-wrapper :deep(.fc-button-primary:not(:disabled).fc-button-active),
.calendar-wrapper :deep(.fc-button-primary:not(:disabled):active) {
  background-color: rgba(var(--v-theme-primary), 0.85);
  border-color: rgba(var(--v-theme-primary), 0.85);
}

.calendar-wrapper :deep(.fc-event) {
  cursor: pointer;
  padding: 2px 4px;
  border-radius: 4px;
}
</style>
