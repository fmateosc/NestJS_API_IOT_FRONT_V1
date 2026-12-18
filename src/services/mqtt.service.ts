// src/services/mqtt.service.ts

import { ref } from 'vue'
import mqtt from 'mqtt'
import type { MqttClient } from 'mqtt'
import type { MqttConfig, MqttConnectionStatus, MqttMessage, MqttQos } from '@/types/mqtt'

/**
 * @description Servicio global de conectividad MQTT del frontend.
 * Conecta el navegador directamente al broker EMQX del VPS vía
 * MQTT-over-WebSocket (los navegadores no soportan TCP crudo, por lo que
 * se usa el listener `ws:default` de EMQX en el puerto 8083, path `/mqtt`).
 *
 * La configuración sale de las variables `VITE_MQTT_*` (build time):
 *   - VITE_MQTT_HOST       host del broker (ej. 84.247.129.109)
 *   - VITE_MQTT_WS_PORT    puerto WebSocket del broker (8083 por defecto EMQX)
 *   - VITE_MQTT_WS_PATH    path del listener ws (EMQX usa `/mqtt`)
 *   - VITE_MQTT_USE_TLS    'true' => wss:// (requiere listener wss:default 8084)
 *   - VITE_MQTT_USERNAME   usuario MQTT (mismo `mqttApiUser` de general_settings)
 *   - VITE_MQTT_PASSWORD   contraseña MQTT (`mqttApiPassword` de general_settings)
 *   - VITE_MQTT_DEFAULT_TOPIC  (opcional) tópico de auto-suscripción al conectar
 *
 * Convención de tópicos heredada del backend (MqttService de la API):
 * los dispositivos de cada usuario publican bajo `/<username>/...` y el
 * super-usuario `emqx` puede escuchar todo con el wildcard `/+/#`.
 */

/** Estado compartido (reactivo) de la conexión: lo lee cualquier componente. */
export const mqttConnectionStatus = ref<MqttConnectionStatus>('disconnected')

/** Último mensaje recibido (reactivo). */
export const lastMqttMessage = ref<MqttMessage | null>(null)

let mqttClient: MqttClient | null = null

/**
 * @description Resuelve la configuración MQTT desde `import.meta.env`.
 * Devuelve `null` si falta el host (feature deshabilitada).
 */
export function getMqttConfig(): MqttConfig | null {
  const host = import.meta.env.VITE_MQTT_HOST as string | undefined
  if (!host)
    return null

  const port = (import.meta.env.VITE_MQTT_WS_PORT as string | undefined) || '8083'
  const path = (import.meta.env.VITE_MQTT_WS_PATH as string | undefined) || '/mqtt'
  const useTls = String(import.meta.env.VITE_MQTT_USE_TLS) === 'true'
  const protocol = useTls ? 'wss' : 'ws'

  return {
    url: `${protocol}://${host}:${port}${path}`,
    username: (import.meta.env.VITE_MQTT_USERNAME as string | undefined) || undefined,
    password: (import.meta.env.VITE_MQTT_PASSWORD as string | undefined) || undefined,
    defaultTopic: (import.meta.env.VITE_MQTT_DEFAULT_TOPIC as string | undefined) || undefined,
  }
}

/**
 * @description Conecta (o devuelve) el cliente MQTT singleton.
 * Idempotente: si ya hay un cliente vivo lo devuelve tal cual.
 */
export function connectMqtt(): MqttClient | null {
  if (mqttClient)
    return mqttClient

  const config = getMqttConfig()
  if (!config) {
    mqttConnectionStatus.value = 'error'
    console.warn('[MQTT] VITE_MQTT_HOST no está configurado; conexión omitida.')

    return null
  }

  mqttConnectionStatus.value = 'connecting'

  mqttClient = mqtt.connect(config.url, {
    clientId: `Frontend_${Math.random().toString(16).slice(2, 10)}`,
    username: config.username,
    password: config.password,
    clean: true,
    keepalive: 60,
    reconnectPeriod: 3000,
    connectTimeout: 30000,
  })

  mqttClient.on('connect', () => {
    mqttConnectionStatus.value = 'connected'
    console.log(`[MQTT] Conectado a ${config.url}`)

    // Auto-suscripción opcional tras conectar (incluye reconexiones)
    if (config.defaultTopic)
      subscribeMqtt(config.defaultTopic)
  })

  mqttClient.on('reconnect', () => {
    mqttConnectionStatus.value = 'reconnecting'
  })

  mqttClient.on('offline', () => {
    mqttConnectionStatus.value = 'disconnected'
  })

  mqttClient.on('error', err => {
    mqttConnectionStatus.value = 'error'
    console.error(`[MQTT] Error de conexión: ${err.message}`)
  })

  mqttClient.on('close', () => {
    if (mqttConnectionStatus.value !== 'reconnecting')
      mqttConnectionStatus.value = 'disconnected'
  })

  mqttClient.on('message', (topic, payload) => {
    const raw = payload.toString()
    let data: unknown

    try {
      data = JSON.parse(raw)
    }
    catch {
      data = undefined
    }

    lastMqttMessage.value = { topic, raw, data, receivedAt: new Date() }
  })

  return mqttClient
}

/**
 * @description Suscripción a un tópico (admite wildcards MQTT `+` y `#`).
 * Conecta el cliente si aún no existe.
 */
export function subscribeMqtt(topic: string, qos: MqttQos = 0): Promise<void> {
  return new Promise((resolve, reject) => {
    const client = connectMqtt()
    if (!client)
      return reject(new Error('MQTT no configurado (falta VITE_MQTT_HOST).'))

    client.subscribe(topic, { qos }, err => {
      if (err)
        return reject(err)
      console.log(`[MQTT] Suscripción OK a "${topic}"`)
      resolve()
    })
  })
}

/**
 * @description Publica un payload en un tópico. Acepta string u objeto
 * (se serializa a JSON). Útil para mandar comandos a dispositivos.
 */
export function publishMqtt(topic: string, payload: string | object, qos: MqttQos = 0): Promise<void> {
  return new Promise((resolve, reject) => {
    const client = connectMqtt()
    if (!client)
      return reject(new Error('MQTT no configurado (falta VITE_MQTT_HOST).'))

    const body = typeof payload === 'string' ? payload : JSON.stringify(payload)

    client.publish(topic, body, { qos }, err => {
      if (err)
        return reject(err)
      resolve()
    })
  })
}

/**
 * @description Desconexión graciosa y destrucción del singleton.
 */
export function disconnectMqtt(): void {
  if (mqttClient) {
    mqttClient.end()
    mqttClient = null
  }
  mqttConnectionStatus.value = 'disconnected'
}
