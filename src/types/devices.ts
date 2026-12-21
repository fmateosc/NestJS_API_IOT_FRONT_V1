// src/types/devices.ts

export type DeviceType = 'ESP32' | 'ARDUINO'

export interface DeviceLocation {
  longitude: number
  latitude: number
}

export interface DeviceOwnerSummary {
  id: string
  username: string
  email?: string
  firstName?: string
  lastName?: string
}

export interface DeviceItem {
  id: string
  deviceType: DeviceType
  deviceName: string
  deviceSerial: string
  deviceDescription: string | null
  deviceLocation: DeviceLocation | null
  bridgeRuleId: string | null
  bridgeRuleEnabled: boolean | null
  deviceOnline: boolean
  deviceStatus: boolean
  deviceLastseen: string
  createUserId?: DeviceOwnerSummary | null
  createdAt?: string
  updatedAt?: string
}

export interface CreateDevicePayload {
  deviceName: string
  deviceSerial: string
  deviceType?: DeviceType
  deviceDescription?: string
  deviceLocation?: DeviceLocation
}

export interface UpdateDevicePayload {
  deviceName?: string
  deviceSerial?: string
  deviceType?: DeviceType
  deviceDescription?: string
  deviceLocation?: DeviceLocation
  deviceStatus?: boolean
  bridgeRuleEnabled?: boolean
}

export interface DevicesListResponse {
  limit: number
  offset: number
  count: number
  devices: DeviceItem[]
}

export interface DeviceMutationResponse {
  status: boolean
  message: string
  device?: DeviceItem
}

export interface DeviceSettingsRecord {
  id: string
  deviceData: Record<string, any> | null
  platformData: Record<string, any> | null
  isSynced: boolean
  lastDeviceReport: string | null
  lastPlatformPush: string | null
}

export interface GetDeviceSettingsResponse {
  status: boolean
  message: string
  settings: DeviceSettingsRecord | null
}

export type DevicePushTarget = 'wifi' | 'mqtt' | 'time'

export interface DeviceCommandResponse {
  status: boolean
  message: string
}
