export type AccessLevel = 'ADMIN' | 'ROOT'

export interface User {
  id: string
  username: string
  userAccess: AccessLevel
  userFullName: string | null
  userEmail: string
  isSuperuser: boolean
  userLogin: boolean
  isVerified: boolean
  isTwoStepAuthEnabled: boolean
  timezone: string
  userOrigin: string
  userStatus: boolean
  createdAt: string
  updatedAt: string
}

export interface RegisterUserPayload {
  username: string
  userEmail: string
  password: string
}

export interface RegisterUserResponse {
  status: boolean
  message: string
  user: User
}
