// src/types/users.ts

export type UserAccessLevel = 'ROOT' | 'ADMIN'

export interface UserItem {
  id: string
  username: string
  userEmail: string
  userFullName?: string | null
  userAccess: UserAccessLevel
  userStatus: boolean
  userLogin?: boolean
  userOrigin?: string | null
  isVerified: boolean
  isTwoStepAuthEnabled: boolean
  isSuperuser?: boolean
  timezone?: string
  userLastseen?: string | null
  createdAt?: string
  updatedAt?: string
}

export interface UsersListResponse {
  limit: number
  offset: number
  count: number
  users: UserItem[]
}

export interface CreateRootUserPayload {
  username: string
  userEmail: string
  password: string
}

export interface UpdateUserPayload {
  userFullName?: string
  userEmail?: string
  userAccess?: UserAccessLevel
  userStatus?: boolean
  isVerified?: boolean
  timezone?: string
}

export interface UserMutationResponse {
  status: boolean
  message?: string
  user: UserItem
}
