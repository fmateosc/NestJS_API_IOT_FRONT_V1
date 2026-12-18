// src/types/mqtt.ts

/**
 * Estado del ciclo de vida de la conexión MQTT del frontend.
 */
export type MqttConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'error'

/**
 * Mensaje MQTT normalizado que consume la UI.
 * `data` es el payload parseado a JSON cuando es posible; si el payload
 * no es JSON válido, queda en `undefined` y el texto crudo vive en `raw`.
 */
export interface MqttMessage {
  topic: string
  raw: string
  data?: unknown
  receivedAt: Date
}

/**
 * Configuración de conexión MQTT-over-WebSocket resuelta desde
 * las variables de entorno VITE_MQTT_* (congeladas en build time por Vite).
 */
export interface MqttConfig {
  /** URL completa ws(s)://host:puerto/path */
  url: string
  username?: string
  password?: string
  /** Tópico al que suscribirse automáticamente tras conectar (opcional) */
  defaultTopic?: string
}

export type MqttQos = 0 | 1 | 2
