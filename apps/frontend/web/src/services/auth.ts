import type { AuthCredentials, CurrentUserResponse, LoginResponse, LogoutResponse, RegisterResponse } from '@zzx-rag-ai/contracts'

import { apiRequest } from './api'

const sendCredentials = <T>(path: string, credentials: AuthCredentials) =>
    apiRequest<T>(path, {
        method: 'POST',
        body: JSON.stringify(credentials),
    })

export const login = (credentials: AuthCredentials): Promise<LoginResponse> => sendCredentials<LoginResponse>('/auth/login', credentials)

export const register = (credentials: AuthCredentials): Promise<RegisterResponse> =>
    sendCredentials<RegisterResponse>('/user/register', credentials)

export const currentUser = (): Promise<CurrentUserResponse> => apiRequest<CurrentUserResponse>('/currentUser')

export const logout = (): Promise<LogoutResponse> => apiRequest<LogoutResponse>('/auth/logout', { method: 'POST' })
