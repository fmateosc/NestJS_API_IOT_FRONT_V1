import type { VerticalNavItems } from '@layouts/types'

export function getVerticalNavItems(isRoot: boolean): VerticalNavItems {
  const items: VerticalNavItems = [
    {
      title: 'Inicio',
      to: { name: 'root' },
      icon: { icon: 'tabler-smart-home' },
    },
    {
      title: 'Dispositivos',
      to: { name: 'devices' },
      icon: { icon: 'tabler-cpu' },
    },
    {
      title: 'Tareas',
      icon: { icon: 'tabler-calendar-time' },
      children: [
        {
          title: 'Registrar Tarea',
          to: { name: 'tasks' },
        },
        {
          title: 'Calendario',
          to: { name: 'tasks-calendar' },
        },
      ],
    },
    {
      title: 'Mensajes',
      to: { name: 'messages' },
      icon: { icon: 'tabler-message-dots' },
    },
    {
      title: 'Mi Perfil',
      to: { name: 'profile' },
      icon: { icon: 'tabler-user-circle' },
    },
  ]

  if (isRoot) {
    items.push({
      title: 'Usuarios',
      to: { name: 'users' },
      icon: { icon: 'tabler-users' },
    })
    items.push({
      title: 'Configuración',
      to: { name: 'settings' },
      icon: { icon: 'tabler-settings' },
    })
    items.push({
      title: 'Clientes EMQX',
      to: { name: 'emqx-clients' },
      icon: { icon: 'tabler-antenna-bars-5' },
    })
    items.push({
      title: 'Métricas EMQX',
      to: { name: 'emqx-metrics' },
      icon: { icon: 'tabler-chart-bar' },
    })
    items.push({
      title: 'Ajustes Generales',
      to: { name: 'general-settings' },
      icon: { icon: 'tabler-settings-cog' },
    })
    items.push({
      title: 'Logs',
      to: { name: 'logs' },
      icon: { icon: 'tabler-file-text' },
    })
  }

  return items
}

export default getVerticalNavItems(false)
