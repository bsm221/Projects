import client from './client'
import type { SearchCriteria, NoteDetailsDto } from '../types'

export const searchApi = {
  searchNotes: async (criteria: SearchCriteria): Promise<NoteDetailsDto[]> => {
    const req = {
      searchText: criteria.searchText ?? null,
      topicIds: criteria.topicIDs ?? [],
      labelIds: criteria.labelIDs ?? [],
      dateFrom: criteria.dateFrom ?? null,
      dateTo: criteria.dateTo ?? null,
      sortBy: criteria.sortBy ?? 'ModifiedDate',
      sortDirection: criteria.sortDirection ?? 'desc',
      pageNumber: criteria.pageNumber ?? 1,
      pageSize: criteria.pageSize ?? 1000,

      // ✅ Admin mode (maps to SearchNotesDto.ViewAll)
      viewAll: criteria.viewAll ?? false,

      // ✅ NEW: include shared notes toggle (maps to SearchNotesDto.IncludeShared)
      includeShared: criteria.includeShared ?? true
    }

    const { data } = await client.post<any>('/search/notes', req)

    // Search endpoint returns SearchResultsDto with Results list (camelCase => results)
    return Array.isArray(data?.results) ? data.results : []
  }
}