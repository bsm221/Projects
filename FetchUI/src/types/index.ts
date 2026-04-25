export interface PaginatedResult<T> {
  items: T[]
  totalCount: number
  pageNumber: number
  pageSize: number
  totalPages: number
  hasPreviousPage: boolean
  hasNextPage: boolean
}

// =============================================
// Auth / Users
// =============================================
export interface UserDto {
  userID: number
  username: string
  email: string
  fullName?: string
  isAdmin: boolean
  isActive: boolean
  createdDate: string
}

export interface LoginDto {
  username: string
  password: string
}

export interface RegisterUserDto {
  username: string
  email: string
  password: string
  fullName?: string
}

export interface LoginResponseDto {
  userID: number
  username: string
  fullName?: string
  isAdmin: boolean
  token: string
}

// =============================================
// Notes
// =============================================
export type NoteDetailsDto = {
  notesID: number
  notes: string
  createdDate: string
  modifiedDate: string

  createdByUserID?: number | null
  createdByUsername?: string | null
  createdByFullName?: string | null

  modifiedByUserID?: number | null
  modifiedByUsername?: string | null
  modifiedByFullName?: string | null

  attachmentCount: number

  topics: { topicID: number; description: string }[]
  labels: { labelID: number; labelName: string; colorCode?: string | null }[]

  // ✅ permissions + visibility
  isShared: boolean
  canEdit: boolean
  canDelete: boolean
}

export interface CreateNoteDto {
  notes: string
  topicIds: number[]
  labelIds: number[]

  // ✅ NEW
  isShared?: boolean
}

export interface UpdateNoteDto {
  notes: string
  topicIds: number[]
  labelIds: number[]

  // ✅ NEW
  isShared?: boolean
}

export interface NoteMappingDto {
  noteMapID: number
  notesID: number
  topicID: number
  topicDescription: string
  labelID: number
  labelName: string
  colorCode?: string
  createdDate: string
  displayOrder?: number
}

// Search criteria used by UI (Advanced search + backend search)
export interface SearchCriteria {
  searchText?: string
  topicIDs?: number[]
  labelIDs?: number[]
  dateFrom?: string
  dateTo?: string
  sortBy?: string
  sortDirection?: string
  pageNumber?: number
  pageSize?: number

  // ✅ Admin viewAll for search
  viewAll?: boolean

  // ✅ NEW: "Show Shared Notes" toggle drives this
  includeShared?: boolean
}

// =============================================
// Topics
// =============================================
export interface TopicDto {
  topicID: number
  description: string
  notes?: string
  parentTopicID?: number
  createdDate: string
  modifiedDate: string
  isActive: boolean
}

export interface CreateTopicDto {
  description: string
  notes?: string
  parentTopicID?: number
}

export interface UpdateTopicDto {
  description: string
  notes?: string
  parentTopicID?: number
}

// =============================================
// Labels
// =============================================
export interface LabelDto {
  labelID: number
  labelName: string
  description?: string
  colorCode?: string
  createdDate: string
  isActive: boolean
}

export interface CreateLabelDto {
  labelName: string
  description?: string
  colorCode?: string
}

export interface UpdateLabelDto {
  labelName: string
  description?: string
  colorCode?: string
}

// =============================================
// Attachments
// =============================================
export interface AttachmentDto {
  attachmentID: number
  notesID: number
  fileName: string
  fileType?: string
  fileSize?: number
  createdDate: string
}

export interface CreateAttachmentDto {
  notesID: number
  fileName: string
  fileType?: string
  fileSize?: number
  fileContent: string // base64
}

// =============================================
// Helper functions (mirrors C# helpers)
// =============================================
export const formatFileSize = (bytes?: number): string => {
  if (!bytes) return 'Unknown'
  const sizes = ['B', 'KB', 'MB', 'GB']
  let len = bytes
  let order = 0
  while (len >= 1024 && order < sizes.length - 1) {
    order++
    len = len / 1024
  }
  return `${len.toFixed(2).replace(/\.?0+$/, '')} ${sizes[order]}`
}

export const getFileIcon = (fileType?: string): string => {
  if (!fileType) return 'file'
  if (fileType.includes('pdf')) return 'file-pdf'
  if (fileType.includes('word') || fileType.includes('document')) return 'file-word'
  if (fileType.includes('excel') || fileType.includes('spreadsheet')) return 'file-excel'
  if (fileType.includes('powerpoint') || fileType.includes('presentation')) return 'file-ppt'
  if (fileType.includes('image')) return 'file-image'
  if (fileType.includes('video')) return 'video-camera'
  if (fileType.includes('audio')) return 'audio'
  if (fileType.includes('zip') || fileType.includes('rar')) return 'file-zip'
  if (fileType.includes('text')) return 'file-text'
  return 'file'
}
