import { jwtDecode } from 'jwt-decode'

interface JwtPayloadClaims {
  userId?: string
  access?: string
  exp?: number
}

/**
 * Checks whether a JWT string is structurally valid and not expired.
 */
export function isTokenValid(token: string | null | undefined): boolean {
  if (!token)
    return false

  try {
    const decoded = jwtDecode<JwtPayloadClaims>(token)
    if (!decoded.exp)
      return true

    return decoded.exp * 1000 > Date.now()
  }
  catch {
    return false
  }
}
