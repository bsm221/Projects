import client from './client'
import type { LoginDto, LoginResponseDto, RegisterUserDto, UserDto } from '../types'

type RefreshResponseDto = { token: string }

export const authApi = {
  login: async (dto: LoginDto): Promise<LoginResponseDto> => {
    const { data } = await client.post<LoginResponseDto>('/auth/login', dto)
    return data
  },

  // ✅ returns token string (matches AppLayout expectation)
  refresh: async (): Promise<string> => {
    const { data } = await client.post<RefreshResponseDto>('/auth/refresh')
    if (!data?.token) throw new Error('Refresh did not return token')
    return data.token
  },

  register: async (dto: RegisterUserDto): Promise<UserDto> => {
    const { data } = await client.post<UserDto>('/auth/register', dto)
    return data
  },

  getUsers: async (): Promise<UserDto[]> => {
    const { data } = await client.get<UserDto[]>('/auth/users')
    return data
  }
}
