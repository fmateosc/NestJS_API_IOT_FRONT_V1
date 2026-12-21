<script setup lang="ts">
import { extractApiErrorMessage } from '@/services/api'
import { usersService } from '@/services/users.service'
import type { UserAccessLevel, UserItem } from '@/types/users'

definePage({
  meta: {
    requiresRoot: true,
  },
})

// ──────────────────────────────────────────────
//  Estado de listado
// ──────────────────────────────────────────────
const users = ref<UserItem[]>([])
const isLoading = ref(true)
const errorMessage = ref('')
const successMessage = ref('')
const search = ref('')

const headers = [
  { title: 'Usuario', key: 'username', sortable: true },
  { title: 'Correo', key: 'userEmail', sortable: true },
  { title: 'Rol', key: 'userAccess', sortable: true },
  { title: 'Verificado', key: 'isVerified', sortable: true },
  { title: '2FA', key: 'isTwoStepAuthEnabled', sortable: true },
  { title: 'Estado', key: 'userStatus', sortable: true },
  { title: 'Último acceso', key: 'userLastseen', sortable: true },
  { title: 'Acciones', key: 'actions', sortable: false, align: 'end' as const },
]

const totalCount = computed(() => users.value.length)
const verifiedCount = computed(() => users.value.filter(u => u.isVerified).length)
const twoFaCount = computed(() => users.value.filter(u => u.isTwoStepAuthEnabled).length)
const rootCount = computed(() => users.value.filter(u => u.userAccess === 'ROOT').length)

async function fetchUsers() {
  isLoading.value = true
  errorMessage.value = ''
  try {
    const res = await usersService.getAll()

    users.value = res.users ?? []
  }
  catch (err) {
    errorMessage.value = extractApiErrorMessage(err, 'No se pudo cargar la lista de usuarios.')
  }
  finally {
    isLoading.value = false
  }
}

onMounted(fetchUsers)

// ──────────────────────────────────────────────
//  Crear usuario (ROOT)
// ──────────────────────────────────────────────
const createDialog = ref(false)
const createSaving = ref(false)
const showCreatePassword = ref(false)
const createForm = reactive({
  username: '',
  userEmail: '',
  password: '',
})

function openCreate() {
  createForm.username = ''
  createForm.userEmail = ''
  createForm.password = ''
  showCreatePassword.value = false
  createDialog.value = true
}

async function submitCreate() {
  if (!createForm.username.trim() || !createForm.userEmail.trim() || !createForm.password)
    return
  createSaving.value = true
  errorMessage.value = ''
  successMessage.value = ''

  try {
    await usersService.createByRoot({
      username: createForm.username.trim().toLowerCase(),
      userEmail: createForm.userEmail.trim(),
      password: createForm.password,
    })
    successMessage.value = `Usuario "${createForm.username.trim().toLowerCase()}" creado y auto-verificado.`
    createDialog.value = false
    await fetchUsers()
  }
  catch (err) {
    errorMessage.value = extractApiErrorMessage(err, 'No se pudo crear el usuario.')
  }
  finally {
    createSaving.value = false
  }
}

// ──────────────────────────────────────────────
//  Editar usuario
// ──────────────────────────────────────────────
const editDialog = ref(false)
const editSaving = ref(false)
const editingUser = ref<UserItem | null>(null)
const editForm = reactive({
  userFullName: '',
  userEmail: '',
  userAccess: 'ADMIN' as UserAccessLevel,
  userStatus: true,
  isVerified: true,
  timezone: 'America/La_Paz',
})

function openEdit(user: UserItem) {
  editingUser.value = user
  editForm.userFullName = user.userFullName ?? ''
  editForm.userEmail = user.userEmail
  editForm.userAccess = user.userAccess
  editForm.userStatus = user.userStatus
  editForm.isVerified = user.isVerified
  editForm.timezone = user.timezone ?? 'America/La_Paz'
  editDialog.value = true
}

async function submitEdit() {
  if (!editingUser.value)
    return
  editSaving.value = true
  errorMessage.value = ''
  successMessage.value = ''

  try {
    await usersService.update(editingUser.value.id, {
      userFullName: editForm.userFullName.trim() || undefined,
      userEmail: editForm.userEmail.trim(),
      userAccess: editForm.userAccess,
      userStatus: editForm.userStatus,
      isVerified: editForm.isVerified,
      timezone: editForm.timezone.trim() || undefined,
    })
    successMessage.value = `Usuario "${editingUser.value.username}" actualizado.`
    editDialog.value = false
    await fetchUsers()
  }
  catch (err) {
    errorMessage.value = extractApiErrorMessage(err, 'No se pudo actualizar el usuario.')
  }
  finally {
    editSaving.value = false
  }
}

// ──────────────────────────────────────────────
//  Eliminar usuario (Cascada)
// ──────────────────────────────────────────────
const deleteDialog = ref(false)
const deleteLoading = ref(false)
const deleteTarget = ref<UserItem | null>(null)

function openDelete(user: UserItem) {
  deleteTarget.value = user
  deleteDialog.value = true
}

async function confirmDelete() {
  if (!deleteTarget.value)
    return
  deleteLoading.value = true
  errorMessage.value = ''
  successMessage.value = ''

  try {
    await usersService.remove(deleteTarget.value.id)
    successMessage.value = `Usuario "${deleteTarget.value.username}" eliminado junto con sus dispositivos y datos.`
    deleteDialog.value = false
    await fetchUsers()
  }
  catch (err) {
    errorMessage.value = extractApiErrorMessage(err, 'No se pudo eliminar el usuario.')
  }
  finally {
    deleteLoading.value = false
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
    <!-- KPIs -->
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
                Total usuarios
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
              <VIcon icon="tabler-users" />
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
                Verificados
              </div>
              <div class="text-h4 font-weight-bold mt-1 text-success">
                {{ verifiedCount }}
              </div>
            </div>
            <VAvatar
              color="success"
              variant="tonal"
              rounded
              size="42"
            >
              <VIcon icon="tabler-mail-check" />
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
                Con 2FA activo
              </div>
              <div class="text-h4 font-weight-bold mt-1 text-info">
                {{ twoFaCount }}
              </div>
            </div>
            <VAvatar
              color="info"
              variant="tonal"
              rounded
              size="42"
            >
              <VIcon icon="tabler-shield-lock" />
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
                Administradores ROOT
              </div>
              <div class="text-h4 font-weight-bold mt-1 text-warning">
                {{ rootCount }}
              </div>
            </div>
            <VAvatar
              color="warning"
              variant="tonal"
              rounded
              size="42"
            >
              <VIcon icon="tabler-crown" />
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
            icon="tabler-users"
            size="32"
            color="primary"
          />
        </template>

        <VCardTitle>Gestión de Usuarios</VCardTitle>
        <VCardSubtitle>Administración global de cuentas y accesos (solo ROOT)</VCardSubtitle>

        <template #append>
          <div class="d-flex align-center gap-3">
            <VBtn
              variant="tonal"
              size="small"
              prepend-icon="tabler-refresh"
              :loading="isLoading"
              @click="fetchUsers"
            >
              Actualizar
            </VBtn>
            <VBtn
              color="primary"
              size="small"
              prepend-icon="tabler-user-plus"
              @click="openCreate"
            >
              Nuevo usuario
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

      <VCardText class="d-flex justify-end pb-0">
        <div style="max-inline-size: 300px; inline-size: 100%;">
          <VTextField
            v-model="search"
            density="compact"
            variant="outlined"
            placeholder="Buscar usuario o correo…"
            prepend-inner-icon="tabler-search"
            clearable
            hide-details
          />
        </div>
      </VCardText>

      <VDataTable
        :headers="headers"
        :items="users"
        :search="search"
        :loading="isLoading"
        items-per-page-text="Filas por página"
        :no-data-text="isLoading ? 'Cargando…' : 'No hay usuarios registrados.'"
        hover
      >
        <template #item.username="{ item }">
          <div>
            <div class="font-weight-medium text-high-emphasis">
              {{ item.username }}
            </div>
            <div
              v-if="item.userFullName"
              class="text-caption text-disabled"
            >
              {{ item.userFullName }}
            </div>
          </div>
        </template>

        <template #item.userAccess="{ item }">
          <VChip
            size="x-small"
            variant="tonal"
            :color="item.userAccess === 'ROOT' ? 'warning' : 'primary'"
          >
            {{ item.userAccess }}
          </VChip>
        </template>

        <template #item.isVerified="{ item }">
          <VChip
            size="x-small"
            variant="tonal"
            :color="item.isVerified ? 'success' : 'secondary'"
          >
            {{ item.isVerified ? 'Sí' : 'No' }}
          </VChip>
        </template>

        <template #item.isTwoStepAuthEnabled="{ item }">
          <VChip
            size="x-small"
            variant="tonal"
            :color="item.isTwoStepAuthEnabled ? 'info' : 'secondary'"
          >
            {{ item.isTwoStepAuthEnabled ? 'Activo' : 'Inactivo' }}
          </VChip>
        </template>

        <template #item.userStatus="{ item }">
          <VChip
            size="x-small"
            variant="tonal"
            :color="item.userStatus ? 'success' : 'error'"
          >
            {{ item.userStatus ? 'Activo' : 'Bloqueado' }}
          </VChip>
        </template>

        <template #item.userLastseen="{ item }">
          {{ formatDate(item.userLastseen) }}
        </template>

        <template #item.actions="{ item }">
          <div class="d-flex justify-end gap-1">
            <VBtn
              icon
              variant="text"
              size="small"
              color="info"
              title="Editar usuario"
              @click="openEdit(item)"
            >
              <VIcon icon="tabler-edit" />
            </VBtn>
            <VBtn
              icon
              variant="text"
              size="small"
              color="error"
              :disabled="item.userAccess === 'ROOT'"
              :title="item.userAccess === 'ROOT' ? 'Los usuarios ROOT no pueden eliminarse' : 'Eliminar usuario'"
              @click="openDelete(item)"
            >
              <VIcon icon="tabler-trash" />
            </VBtn>
          </div>
        </template>
      </VDataTable>
    </VCard>

    <!-- Modal Crear Usuario -->
    <VDialog
      v-model="createDialog"
      max-width="480"
    >
      <VCard>
        <VCardTitle>Crear nuevo usuario (auto-verificado)</VCardTitle>
        <VDivider />
        <VCardText class="d-flex flex-column gap-4">
          <VTextField
            v-model="createForm.username"
            label="Nombre de usuario *"
            placeholder="Ej. cliente1"
            hint="4-16 caracteres, solo minúsculas y números"
            persistent-hint
          />
          <VTextField
            v-model="createForm.userEmail"
            label="Correo electrónico *"
            type="email"
            placeholder="usuario@ejemplo.com"
          />
          <VTextField
            v-model="createForm.password"
            label="Contraseña *"
            :type="showCreatePassword ? 'text' : 'password'"
            :append-inner-icon="showCreatePassword ? 'tabler-eye-off' : 'tabler-eye'"
            hint="8-20 caracteres, mayúscula, minúscula, número y símbolo"
            persistent-hint
            @click:append-inner="showCreatePassword = !showCreatePassword"
          />
        </VCardText>
        <VCardActions class="justify-end">
          <VBtn
            variant="text"
            @click="createDialog = false"
          >
            Cancelar
          </VBtn>
          <VBtn
            color="primary"
            :loading="createSaving"
            @click="submitCreate"
          >
            Crear usuario
          </VBtn>
        </VCardActions>
      </VCard>
    </VDialog>

    <!-- Modal Editar Usuario -->
    <VDialog
      v-model="editDialog"
      max-width="500"
    >
      <VCard>
        <VCardTitle>Editar usuario — {{ editingUser?.username }}</VCardTitle>
        <VDivider />
        <VCardText class="d-flex flex-column gap-4">
          <VTextField
            v-model="editForm.userFullName"
            label="Nombre completo"
            maxlength="50"
          />
          <VTextField
            v-model="editForm.userEmail"
            label="Correo electrónico *"
            type="email"
          />
          <VSelect
            v-model="editForm.userAccess"
            label="Nivel de acceso"
            :items="['ADMIN', 'ROOT']"
          />
          <VTextField
            v-model="editForm.timezone"
            label="Zona horaria (IANA)"
          />
          <div class="d-flex gap-6">
            <VSwitch
              v-model="editForm.userStatus"
              label="Cuenta activa"
              color="primary"
            />
            <VSwitch
              v-model="editForm.isVerified"
              label="Email verificado"
              color="success"
            />
          </div>
        </VCardText>
        <VCardActions class="justify-end">
          <VBtn
            variant="text"
            @click="editDialog = false"
          >
            Cancelar
          </VBtn>
          <VBtn
            color="primary"
            :loading="editSaving"
            @click="submitEdit"
          >
            Guardar cambios
          </VBtn>
        </VCardActions>
      </VCard>
    </VDialog>

    <!-- Modal Eliminar Usuario -->
    <VDialog
      v-model="deleteDialog"
      max-width="480"
    >
      <VCard>
        <VCardTitle>Eliminar usuario</VCardTitle>
        <VCardText>
          ¿Seguro que deseas eliminar a <strong>{{ deleteTarget?.username }}</strong>?
          Esta acción eliminará en cascada todos sus dispositivos, tareas programadas,
          mensajes de telemetría y bridges en EMQX.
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
  </div>
</template>
