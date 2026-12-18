// src/composables/useMqtt.ts

import type { MqttMessage, MqttQos } from '@/types/mqtt'
import {
  connectMqtt,
  disconnectMqtt,
  lastMqttMessage,
  mqttConnectionStatus,
  publishMqtt,
  subscribeMqtt,
} from '@/services/mqtt.service'

/**
 * @description Composable de acceso al broker EMQX (MQTT-over-WebSocket).
 * Envuelve el servicio singleton `mqtt.service` exponiendo estado reactivo
 * listo para templates y un historial acotado de mensajes recibidos.
 *
 * Uso típico en un componente:
 *   const { status, isConnected, messages, subscribe, publish } = useMqtt()
 *   onMounted(() => subscribe('/+/#'))          // super-usuario: escucha todo
 *   publish('/miusuario/midevice/cmd', { led: 'on' })
 */
const MAX_HISTORY = 100

/**
 * Historial reactivo compartido (más reciente primero), acotado a MAX_HISTORY.
 * Vive a nivel de módulo para que todos los componentes vean el mismo flujo.
 */
const messages = ref<MqttMessage[]>([])

watch(lastMqttMessage, msg => {
  if (!msg)
    return
  messages.value = [msg, ...messages.value].slice(0, MAX_HISTORY)
})

export function useMqtt() {
  const status = computed(() => mqttConnectionStatus.value)
  const isConnected = computed(() => mqttConnectionStatus.value === 'connected')
  const lastMessage = computed(() => lastMqttMessage.value)

  /** Conecta el cliente (idempotente). Devuelve true si hay configuración. */
  const connect = (): boolean => connectMqtt() !== null

  /** Suscripción a un tópico; conecta automáticamente si hace falta. */
  const subscribe = (topic: string, qos: MqttQos = 0): Promise<void> =>
    subscribeMqtt(topic, qos)

  /** Publica un comando/payload en un tópico. */
  const publish = (topic: string, payload: string | object, qos: MqttQos = 0): Promise<void> =>
    publishMqtt(topic, payload, qos)

  /** Desconexión manual (la reconexión automática la gestiona mqtt.js). */
  const disconnect = (): void => disconnectMqtt()

  /** Vacía el historial de mensajes. */
  const clearMessages = (): void => {
    messages.value = []
  }

  return {
    status,
    isConnected,
    lastMessage,
    messages,
    connect,
    subscribe,
    publish,
    disconnect,
    clearMessages,
  }
}
