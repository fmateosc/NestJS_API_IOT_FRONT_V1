import type { HorizontalNavItems } from '@layouts/types'

export function getHorizontalNavItems(isRoot: boolean): HorizontalNavItems {
  const items: HorizontalNavItems = [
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
  ]

  if (isRoot) {
    items.push({
      title: 'Configuración',
      to: { name: 'settings' },
      icon: { icon: 'tabler-settings' },
    })
    items.push({
      title: 'Logs',
      to: { name: 'logs' },
      icon: { icon: 'tabler-file-text' },
    })
  }

  return items
}

export default getHorizontalNavItems(false)
