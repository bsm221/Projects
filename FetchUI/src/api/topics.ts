import client from './client'
import type { TopicDto, CreateTopicDto, UpdateTopicDto } from '../types'
import type { TopicWithRelationsDto } from './fetchApi'

export const topicsApi = {
  getAll: async (): Promise<TopicDto[]> => {
    const { data } = await client.get<TopicDto[]>('/topics')
    return data
  },

  getById: async (id: number): Promise<TopicDto> => {
    const { data } = await client.get<TopicDto>(`/topics/${id}`)
    return data
  },

  create: async (dto: CreateTopicDto): Promise<TopicDto> => {
    const { data } = await client.post<TopicDto>('/topics', dto)
    return data
  },

  update: async (id: number, dto: UpdateTopicDto): Promise<void> => {
    await client.put(`/topics/${id}`, dto)
  },

  delete: async (id: number): Promise<void> => {
    await client.delete(`/topics/${id}`)
  },

  getAllWithRelations: async (): Promise<TopicWithRelationsDto[]> => {
    const { data } = await client.get<TopicWithRelationsDto[]>('/topics/with-relations')
    return data
  },

  addParent: async (topicId: number, parentId: number): Promise<void> => {
    await client.post(`/topics/${topicId}/add-parent/${parentId}`)
  },

  removeParent: async (topicId: number, parentId: number): Promise<void> => {
    await client.delete(`/topics/${topicId}/remove-parent/${parentId}`)
  }
}
