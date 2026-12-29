// src/services/devices.service.ts

import { $api } from '@/services/api'
import type {
  CreateDevicePayload,
  DeviceCommandResponse,
  DeviceMutationResponse,
  DevicePushTarget,
  DeviceType,
  DevicesListResponse,
  GetDeviceSettingsResponse,
  UpdateDevicePayload,
} from '@/types/devices'

export interface DevicesQueryParams {
  limit?: number
  offset?: number
  type?: DeviceType | ''
  search?: string
  userId?: string
}

export const devicesService = {
  async getAll(params: DevicesQueryParams = {}): Promise<DevicesListResponse> {
    const query: Record<string, string | number> = {}
    if (params.limit !== undefined)
      query.limit = params.limit
    if (params.offset !== undefined)
      query.offset = params.offset
    if (params.type)
      query.type = params.type
    if (params.search?.trim())
      query.search = params.search.trim()
    if (params.userId)
      query.userId = params.userId

    return await $api<DevicesListResponse>('/devices/all', { query })
  },

  async getById(deviceId: string): Promise<DeviceMutationResponse> {
    return await $api<DeviceMutationResponse>(`/devices/find/${deviceId}`)
  },

  async create(payload: CreateDevicePayload): Promise<DeviceMutationResponse> {
    return await $api<DeviceMutationResponse>('/devices/register', {
      method: 'POST',
      body: payload,
    })
  },

  async update(deviceId: string, payload: UpdateDevicePayload): Promise<DeviceMutationResponse> {
    return await $api<DeviceMutationResponse>(`/devices/update/${deviceId}`, {
      method: 'PUT',
      body: payload,
    })
  },

  async remove(deviceId: string): Promise<DeviceMutationResponse> {
    return await $api<DeviceMutationResponse>(`/devices/delete/${deviceId}`, {
      method: 'DELETE',
    })
  },

  // ── Cloud Sync (Device Settings) ──

  async getSettings(deviceId: string): Promise<GetDeviceSettingsResponse> {
    return await $api<GetDeviceSettingsResponse>(`/devices/${deviceId}/settings`)
  },

  async updatePlatformSettings(
    deviceId: string,
    platformData: Record<string, any>,
  ): Promise<GetDeviceSettingsResponse> {
    return await $api<GetDeviceSettingsResponse>(`/devices/${deviceId}/settings/platform`, {
      method: 'PUT',
      body: platformData,
    })
  },

  async pushSettings(deviceId: string, target: DevicePushTarget): Promise<DeviceCommandResponse> {
    return await $api<DeviceCommandResponse>(`/devices/${deviceId}/settings/push/${target}`, {
      method: 'POST',
    })
  },

  async pullSettings(deviceId: string): Promise<DeviceCommandResponse> {
    return await $api<DeviceCommandResponse>(`/devices/${deviceId}/settings/pull`, {
      method: 'POST',
    })
  },

  async restartDevice(deviceId: string): Promise<DeviceCommandResponse> {
    return await $api<DeviceCommandResponse>(`/devices/${deviceId}/restart`, {
      method: 'POST',
    })
  },

  async restoreDevice(deviceId: string): Promise<DeviceCommandResponse> {
    return await $api<DeviceCommandResponse>(`/devices/${deviceId}/restore`, {
      method: 'POST',
    })
  },
}
