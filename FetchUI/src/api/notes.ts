import client from './client'
import type { NoteDetailsDto, CreateNoteDto, UpdateNoteDto } from '../types'

export const notesApi = {
  getAll: async (args?: {
    viewAll?: boolean
    includeShared?: boolean
    pageNumber?: number
    pageSize?: number
  }): Promise<NoteDetailsDto[]> => {
    const params: Record<string, unknown> = {
      pageNumber: args?.pageNumber ?? 1,
      pageSize: args?.pageSize ?? 50
    }

    // ✅ Support admin viewAll
    if (args?.viewAll !== undefined) params.viewAll = args.viewAll

    // ✅ Support "Show Shared Notes" toggle
    if (args?.includeShared !== undefined) params.includeShared = args.includeShared

    const { data } = await client.get<NoteDetailsDto[]>('/notes', { params })
    return data
  },

  getById: async (id: number, args?: { adminViewAllMode?: boolean }): Promise<NoteDetailsDto> => {
    const params: Record<string, unknown> = {}
    if (args?.adminViewAllMode === true) params.adminViewAllMode = true

    const { data } = await client.get<NoteDetailsDto>(`/notes/${id}`, { params })
    return data
  },

  getDetails: async (id: number, args?: { adminViewAllMode?: boolean }): Promise<NoteDetailsDto> => {
    const params: Record<string, unknown> = {}
    if (args?.adminViewAllMode === true) params.adminViewAllMode = true

    const { data } = await client.get<NoteDetailsDto>(`/notes/${id}`, { params })
    return data
  },

  create: async (dto: CreateNoteDto): Promise<NoteDetailsDto> => {
    const { data } = await client.post<NoteDetailsDto>('/notes', dto)
    return data
  },

  update: async (
    id: number,
    dto: UpdateNoteDto,
    args?: { adminViewAllMode?: boolean }
  ): Promise<void> => {
    const params: Record<string, unknown> = {}
    if (args?.adminViewAllMode === true) params.adminViewAllMode = true

    await client.put(`/notes/${id}`, dto, { params })
  },

  delete: async (id: number): Promise<void> => {
    await client.delete(`/notes/${id}`)
  }
}