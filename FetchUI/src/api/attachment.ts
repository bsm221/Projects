import client from './client'
import type { AttachmentDto, CreateAttachmentDto } from '../types'

type AdminModeArgs = {
  adminViewAllMode?: boolean
}

export const attachmentsApi = {
  // Get attachments for a note (read)
  getByNote: async (notesId: number): Promise<AttachmentDto[]> => {
    const { data } = await client.get<AttachmentDto[]>('/attachments', {
      params: { notesId }
    })
    return data
  },

  // Download attachment blob (read)
  download: async (id: number): Promise<Blob> => {
    const { data } = await client.get(`/attachments/${id}/download`, {
      responseType: 'blob'
    })
    return data
  },

  // ✅ Multipart upload (write)
  // Adds support for adminViewAllMode query param (Option B)
  uploadBatch: async (notesId: number, files: File[], args?: AdminModeArgs): Promise<AttachmentDto[]> => {
    const formData = new FormData()

    // Must match API: [FromForm] int notesId
    formData.append('notesId', notesId.toString())

    files.forEach(file => {
      formData.append('files', file)
    })

    const params: Record<string, unknown> = {}
    if (args?.adminViewAllMode === true) params.adminViewAllMode = true

    console.log(`📎 Uploading ${files.length} files for note ${notesId}`)

    const { data } = await client.post<AttachmentDto[]>(
      '/attachments/upload',
      formData,
      {
        params,
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      }
    )

    console.log(`✅ Upload complete: ${data.length} attachments saved`)
    return data
  },

  // Delete attachment (write)
  // Adds support for adminViewAllMode query param (Option B)
  delete: async (id: number, args?: AdminModeArgs): Promise<void> => {
    const params: Record<string, unknown> = {}
    if (args?.adminViewAllMode === true) params.adminViewAllMode = true

    await client.delete(`/attachments/${id}`, { params })
  },

  // uploadFiles wraps uploadBatch (write)
  uploadFiles: async (notesId: number, files: File[], args?: AdminModeArgs): Promise<AttachmentDto[]> => {
    return attachmentsApi.uploadBatch(notesId, files, args)
  }
}

// Helper: trigger browser download from blob (unchanged)
export const downloadBlob = (blob: Blob, fileName: string) => {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

// =============================================
// LEGACY: Keep old base64 approach as fallback
// Only use if you need to support old /batch endpoint
// =============================================

const fileToBase64 = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve((reader.result as string).split(',')[1])
    reader.onerror = reject
    reader.readAsDataURL(file)
  })

// Old approach - keep for reference but not used anymore
export const uploadBatchLegacy = async (attachments: CreateAttachmentDto[], args?: AdminModeArgs): Promise<AttachmentDto[]> => {
  const params: Record<string, unknown> = {}
  if (args?.adminViewAllMode === true) params.adminViewAllMode = true

  const { data } = await client.post<AttachmentDto[]>('/attachments/batch', attachments, { params })
  return data
}

// If you ever need to use the old base64 approach:
export const uploadFilesLegacy = async (notesId: number, files: File[], args?: AdminModeArgs): Promise<AttachmentDto[]> => {
  const dtos: CreateAttachmentDto[] = await Promise.all(
    files.map(async (file) => {
      const base64 = await fileToBase64(file)
      return {
        notesID: notesId,
        fileName: file.name,
        fileType: file.type,
        fileSize: file.size,
        fileContent: base64
      }
    })
  )

  return uploadBatchLegacy(dtos, args)
}