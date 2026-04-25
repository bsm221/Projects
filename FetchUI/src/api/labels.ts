import client from './client'
import type { LabelDto, CreateLabelDto, UpdateLabelDto } from '../types'

export const labelsApi = {
  getAll: async (): Promise<LabelDto[]> => {
    const { data } = await client.get<LabelDto[]>('/labels')
    return data
  },

  getById: async (id: number): Promise<LabelDto> => {
    const { data } = await client.get<LabelDto>(`/labels/${id}`)
    return data
  },

  create: async (dto: CreateLabelDto): Promise<LabelDto> => {
    const { data } = await client.post<LabelDto>('/labels', dto)
    return data
  },

  update: async (id: number, dto: UpdateLabelDto): Promise<void> => {
    await client.put(`/labels/${id}`, dto)
  },

  delete: async (id: number): Promise<void> => {
    await client.delete(`/labels/${id}`)
  }
}

