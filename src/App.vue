<script setup lang="ts">
import { useTheme } from 'vuetify'
import ScrollToTop from '@core/components/ScrollToTop.vue'
import initCore from '@core/initCore'
import { initConfigStore, useConfigStore } from '@core/stores/config'
import { hexToRgb } from '@core/utils/colorConverter'
import { connectMqtt, disconnectMqtt } from '@/services/mqtt.service'
import { useAuthStore } from '@/stores/auth.store'

const { global } = useTheme()

// ℹ️ Sync current theme with initial loader theme
initCore()
initConfigStore()

const configStore = useConfigStore()

const authStore = useAuthStore()

// ℹ️ Conexión MQTT al broker EMQX: se establece cuando hay sesión válida
// y se cierra al cerrar sesión (mqtt.js gestiona la reconexión automática).
watch(
  () => authStore.isAuthenticated,
  isAuthenticated => {
    if (isAuthenticated)
      connectMqtt()
    else
      disconnectMqtt()
  },
  { immediate: true },
)
</script>

<template>
  <VLocaleProvider :rtl="configStore.isAppRTL">
    <!-- ℹ️ This is required to set the background color of active nav link based on currently active global theme's primary -->
    <VApp :style="`--v-global-theme-primary: ${hexToRgb(global.current.value.colors.primary)}`">
      <RouterView />

      <ScrollToTop />
    </VApp>
  </VLocaleProvider>
</template>
