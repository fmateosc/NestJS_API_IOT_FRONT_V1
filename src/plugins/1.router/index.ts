import { setupLayouts } from 'virtual:meta-layouts'
import type { App } from 'vue'

import type { RouteRecordRaw } from 'vue-router/auto'

import { createRouter, createWebHistory } from 'vue-router/auto'
import type { User } from '@/types/user'
import { isTokenValid } from '@/utils/auth'

const GUEST_ONLY_PATHS = new Set(['/login', '/register', '/forgot-password'])

function recursiveLayouts(route: RouteRecordRaw): RouteRecordRaw {
  if (route.children) {
    for (let i = 0; i < route.children.length; i++)
      route.children[i] = recursiveLayouts(route.children[i])

    return route
  }

  return setupLayouts([route])[0]
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  scrollBehavior(to) {
    if (to.hash)
      return { el: to.hash, behavior: 'smooth', top: 60 }

    return { top: 0 }
  },
  extendRoutes: pages => [
    ...[...pages].map(route => recursiveLayouts(route)),
  ],
})

router.beforeEach(to => {
  const accessToken = useCookie<string | null>('accessToken').value
  const userData = useCookie<User | null>('userData').value
  const isLoggedIn = isTokenValid(accessToken)
  const isPublic = Boolean(to.meta.public)

  if (!isPublic && !isLoggedIn) {
    return {
      path: '/login',
      query: to.fullPath && to.fullPath !== '/' ? { to: to.fullPath } : undefined,
    }
  }

  if (isLoggedIn && GUEST_ONLY_PATHS.has(to.path))
    return '/'

  if (to.meta.requiresRoot && userData?.userAccess !== 'ROOT')
    return '/'
})

export { router }

export default function (app: App) {
  app.use(router)
}
