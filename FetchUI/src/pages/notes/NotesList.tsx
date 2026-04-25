import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useUiStore } from '../../store/ui'
import { useAuthStore } from '../../store/auth'

import { Row, Col, List, Typography, Button, Space, Badge,  Empty,  Input,  Segmented,  Tag,  Card,  Avatar,  Spin,
  message,  Menu,  Dropdown,  Switch,  Tooltip} from 'antd'
import {  FolderOutlined,  FileTextOutlined,  PlusOutlined,  ReloadOutlined,  FilterOutlined,  SearchOutlined,  UnorderedListOutlined,  AppstoreOutlined,
  EditOutlined,  SortAscendingOutlined, SortDescendingOutlined,  CalendarOutlined,  DownloadOutlined,  ShareAltOutlined,  LockOutlined} from '@ant-design/icons'
import { topicsApi } from '../../api/topics'
import { notesApi } from '../../api/notes'
import { attachmentsApi, downloadBlob } from '../../api/attachment'
import { searchApi } from '../../api/search'

import type { TopicWithRelationsDto } from '../../api/fetchApi'
import type { NoteDetailsDto, SearchCriteria, AttachmentDto } from '../../types'

import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'
dayjs.extend(relativeTime)

const { Text } = Typography

type ViewDensity = 'compact' | 'comfortable'
type TimeFilter = 'today' | 'week' | 'month' | 'all'
type TopicSort = 'name-asc' | 'name-desc' | 'count-desc' | 'recent-desc'

interface TopicWithNotes extends TopicWithRelationsDto {
  noteCount: number
  mostRecentDate?: Date
}

export default function NotesList() {
  const navigate = useNavigate()

  const user = useAuthStore((s) => s.user)

  const adminViewAllNotes = useUiStore((s) => s.adminViewAllNotes)
  const showSharedNotes = useUiStore((s) => s.showSharedNotes)
  const setShowSharedNotes = useUiStore((s) => s.setShowSharedNotes)

  // Data state
  const [allTopics, setAllTopics] = useState<TopicWithRelationsDto[]>([])
  const [allNotes, setAllNotes] = useState<NoteDetailsDto[]>([])
  const [loading, setLoading] = useState(true)

  // Selection state
  const [selectedTopicId, setSelectedTopicId] = useState<number | null>(null)
  const [selectedNoteId, setSelectedNoteId] = useState<number | null>(null)

  // View controls
  const [viewDensity, setViewDensity] = useState<ViewDensity>('comfortable')
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('week')
  const [quickSearch, setQuickSearch] = useState('')
  const [topicSort, setTopicSort] = useState<TopicSort>('recent-desc')

  // Search state
  const [searchDrawerVisible, setSearchDrawerVisible] = useState(false)
  const [isSearchActive, setIsSearchActive] = useState(false)
  const [activeFilters, setActiveFilters] = useState<SearchCriteria>({})

  // Attachments (preview panel)
  const [existingAttachments, setExistingAttachments] = useState<AttachmentDto[]>([])
  const [attachmentsLoading, setAttachmentsLoading] = useState(false)
  const latestNoteIdRef = useRef<number | null>(null)

  const isAdminViewAllMode = useMemo(
    () => !!user?.isAdmin && adminViewAllNotes,
    [user?.isAdmin, adminViewAllNotes]
  )

  // ---------------------------
  // Load initial topics + notes
  // ---------------------------
  useEffect(() => {
    loadInitialData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminViewAllNotes, showSharedNotes])

  const loadInitialData = async () => {
    setLoading(true)
    try {
      const topics = await topicsApi.getAllWithRelations()
      setAllTopics(topics)

      const viewAll = isAdminViewAllMode
      const includeShared = viewAll ? true : !!showSharedNotes

      const notes = await notesApi.getAll({ viewAll, includeShared })
      setAllNotes(Array.isArray(notes) ? notes : [])

      // Reset selection; "healing" effects will set defaults
      setSelectedTopicId(null)
      setSelectedNoteId(null)

      // Reset search state if this load was triggered by toggles
      // (optional: keep search active; current behavior reloads list)
      if (isSearchActive) {
        setIsSearchActive(false)
        setActiveFilters({})
      }
    } catch (error) {
      console.error('❌ Error loading data:', error)
      message.error('Failed to load data')
    } finally {
      setLoading(false)
    }
  }

  // ---------------------------
  // Derived filtered notes
  // ---------------------------
  const filteredNotes = useMemo(() => {
    let filtered = [...allNotes]

    // Apply time filter (uses modifiedDate)
    if (timeFilter !== 'all') {
      const now = new Date()
      let cutoffDate: Date
      if (timeFilter === 'today') {
        cutoffDate = new Date(now.getFullYear(), now.getMonth(), now.getDate())
      } else if (timeFilter === 'week') {
        cutoffDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
      } else {
        cutoffDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
      }
      filtered = filtered.filter(note => new Date(note.modifiedDate) >= cutoffDate)
    }

    // Apply quick search (content/topics/labels)
    if (quickSearch.trim()) {
      const searchLower = quickSearch.toLowerCase()
      filtered = filtered.filter(note =>
        note.notes.toLowerCase().includes(searchLower) ||
        note.topics?.some(t => t.description.toLowerCase().includes(searchLower)) ||
        note.labels?.some(l => l.labelName.toLowerCase().includes(searchLower))
      )
    }

    return filtered
  }, [allNotes, timeFilter, quickSearch])

  // ---------------------------
  // Build topicsWithNotes + sortedTopics
  // ---------------------------
  const topicsWithNotes: TopicWithNotes[] = useMemo(() => {
    const mapped = allTopics.map(topic => {
      const topicNotes = filteredNotes.filter(note =>
        note.topics?.some(t => t.topicID === topic.topicID)
      )

      const mostRecent = topicNotes.length > 0
        ? topicNotes.reduce((latest, note) =>
          new Date(note.modifiedDate) > new Date(latest.modifiedDate) ? note : latest
        )
        : null

      return {
        ...topic,
        noteCount: topicNotes.length,
        mostRecentDate: mostRecent ? new Date(mostRecent.modifiedDate) : undefined
      }
    })

    // Only show topics that actually have notes in the current filtered set
    return mapped.filter(t => t.noteCount > 0)
  }, [allTopics, filteredNotes])

  const sortedTopics: TopicWithNotes[] = useMemo(() => {
    const copy = [...topicsWithNotes]
    copy.sort((a, b) => {
      switch (topicSort) {
        case 'name-asc':
          return a.description.localeCompare(b.description)
        case 'name-desc':
          return b.description.localeCompare(a.description)
        case 'count-desc':
          return b.noteCount - a.noteCount
        case 'recent-desc': {
          const dateA = a.mostRecentDate ?? new Date(0)
          const dateB = b.mostRecentDate ?? new Date(0)
          return dateB.getTime() - dateA.getTime()
        }
        default:
          return 0
      }
    })
    return copy
  }, [topicsWithNotes, topicSort])

  // ---------------------------
  // Default topic: latest topic by mostRecentDate (NOT by current sort)
  // ---------------------------
  const defaultTopicId = useMemo(() => {
    if (topicsWithNotes.length === 0) return null
    const best = topicsWithNotes.reduce((acc, cur) => {
      const accTime = acc.mostRecentDate ? acc.mostRecentDate.getTime() : 0
      const curTime = cur.mostRecentDate ? cur.mostRecentDate.getTime() : 0
      return curTime > accTime ? cur : acc
    })
    return best.topicID
  }, [topicsWithNotes])

  // ✅ Topic selection healing:
  // If selected topic is null or no longer valid, select latest topic
  useEffect(() => {
    if (!defaultTopicId) {
      setSelectedTopicId(null)
      return
    }

    const topicStillValid =
      selectedTopicId != null && topicsWithNotes.some(t => t.topicID === selectedTopicId)

    if (!topicStillValid) {
      setSelectedTopicId(defaultTopicId)
    }
  }, [defaultTopicId, selectedTopicId, topicsWithNotes])

  // ---------------------------
  // Notes for selected topic (sorted by modifiedDate desc)
  // ---------------------------
  const notesForSelectedTopic = useMemo(() => {
    if (!selectedTopicId) return []
    return filteredNotes
      .filter(note => note.topics?.some(t => t.topicID === selectedTopicId))
      .sort((a, b) => new Date(b.modifiedDate).getTime() - new Date(a.modifiedDate).getTime())
  }, [filteredNotes, selectedTopicId])

  // ✅ Note selection healing:
  // If selected note is null/invalid for topic, select latest note in topic
  useEffect(() => {
    if (!selectedTopicId) {
      setSelectedNoteId(null)
      return
    }

    if (notesForSelectedTopic.length === 0) {
      setSelectedNoteId(null)
      return
    }

    const firstId = notesForSelectedTopic[0].notesID
    const noteStillValid =
      selectedNoteId != null && notesForSelectedTopic.some(n => n.notesID === selectedNoteId)

    if (!noteStillValid) {
      setSelectedNoteId(firstId)
    }
  }, [selectedTopicId, notesForSelectedTopic, selectedNoteId])

  const selectedNote = useMemo(() => {
    if (!selectedNoteId) return null
    return notesForSelectedTopic.find(n => n.notesID === selectedNoteId) ?? null
  }, [notesForSelectedTopic, selectedNoteId])

  const selectedTopic = useMemo(() => {
    return sortedTopics.find(t => t.topicID === selectedTopicId) ?? null
  }, [sortedTopics, selectedTopicId])

  // ---------------------------
  // Attachments loader (preview)
  // ---------------------------
  useEffect(() => {
    if (selectedNoteId != null) {
      loadAttachments(selectedNoteId)
    } else {
      setExistingAttachments([])
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedNoteId])

  const loadAttachments = async (noteId: number) => {
    latestNoteIdRef.current = noteId
    setAttachmentsLoading(true)
    try {
      const results = await attachmentsApi.getByNote(noteId)
      if (latestNoteIdRef.current === noteId) {
        setExistingAttachments(Array.isArray(results) ? results : [])
      }
    } catch (error) {
      if (latestNoteIdRef.current === noteId) setExistingAttachments([])
      message.error('Failed to load attachments')
      console.error('Error loading attachments for note:', noteId, error)
    } finally {
      if (latestNoteIdRef.current === noteId) setAttachmentsLoading(false)
    }
  }

  const handleDownloadAttachment = async (att: AttachmentDto) => {
    try {
      const blob = await attachmentsApi.download(att.attachmentID)
      downloadBlob(blob, att.fileName)
      message.success('Downloaded')
    } catch {
      message.error('Download failed')
    }
  }

  // ---------------------------
  // Actions
  // ---------------------------
  const handleTopicClick = (topicId: number) => setSelectedTopicId(topicId)
  const handleNoteClick = (noteId: number) => setSelectedNoteId(noteId)
  const handleEditNote = () => {
    if (selectedNoteId) navigate(`/notes/edit/${selectedNoteId}`)
  }

  const handleCreateNote = () => navigate('/notes/create')

  // ✅ New note in current topic (preselected topic)
  const handleCreateNoteInTopic = () => {
    if (!selectedTopicId) return
    navigate(`/notes/create?topicId=${selectedTopicId}`)
  }

  const handleOpenSearch = () => setSearchDrawerVisible(true)

  const handleSearch = async (criteria: SearchCriteria) => {
    setLoading(true)
    try {
      const viewAll = isAdminViewAllMode
      const includeShared = viewAll ? true : !!showSharedNotes

      const criteriaWithToggles: SearchCriteria = {
        ...criteria,
        viewAll,
        includeShared
      }

      const searchResults = await searchApi.searchNotes(criteriaWithToggles)
      setAllNotes(Array.isArray(searchResults) ? searchResults : [])

      setIsSearchActive(true)
      setActiveFilters(criteriaWithToggles)
      setSearchDrawerVisible(false)

      // Reset selection; healing will pick latest topic/note from results
      setSelectedTopicId(null)
      setSelectedNoteId(null)

      message.success(`Found ${searchResults.length} notes`)
    } catch (error) {
      console.error('❌ Search error:', error)
      message.error('Search failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleClearSearch = async () => {
    setIsSearchActive(false)
    setActiveFilters({})
    setQuickSearch('')
    setSelectedTopicId(null)
    setSelectedNoteId(null)
    await loadInitialData()
  }

  const getSortLabel = () => {
    switch (topicSort) {
      case 'name-asc': return 'Name A-Z'
      case 'name-desc': return 'Name Z-A'
      case 'count-desc': return 'Most Notes'
      case 'recent-desc': return 'Most Recent'
      default: return 'Most Recent'
    }
  }

  const sortMenu = (
    <Menu onClick={({ key }) => setTopicSort(key as TopicSort)}>
      <Menu.Item key="recent-desc" icon={<CalendarOutlined />}>Most Recent</Menu.Item>
      <Menu.Item key="count-desc" icon={<FileTextOutlined />}>Most Notes</Menu.Item>
      <Menu.Item key="name-asc" icon={<SortAscendingOutlined />}>Name A-Z</Menu.Item>
      <Menu.Item key="name-desc" icon={<SortDescendingOutlined />}>Name Z-A</Menu.Item>
    </Menu>
  )

  const stripHtml = (html: string) => html.replace(/<[^>]+>/g, '')

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 100 }}>
        <Spin size="large" tip="Loading notes..." />
      </div>
    )
  }

  return (
    <>
      {/* Top Control Bar */}
      <Card style={{ marginBottom: 16 }} bodyStyle={{ padding: '12px 16px' }}>
        <Row gutter={16} align="middle">
          <Col flex="auto">
            <Space size="middle" wrap>
              {/* Quick Search */}
              <Input
                placeholder="Search notes..."
                prefix={<SearchOutlined />}
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                allowClear
                style={{ width: 300 }}
              />

              {/* Time Filter */}
              <Segmented
                options={[
                  { label: 'Today', value: 'today' },
                  { label: 'Week', value: 'week' },
                  { label: 'Month', value: 'month' },
                  { label: 'All', value: 'all' }
                ]}
                value={timeFilter}
                onChange={(value) => setTimeFilter(value as TimeFilter)}
              />

              {/* View Density */}
              <Segmented
                options={[
                  { label: 'Compact', value: 'compact', icon: <UnorderedListOutlined /> },
                  { label: 'Comfortable', value: 'comfortable', icon: <AppstoreOutlined /> }
                ]}
                value={viewDensity}
                onChange={(value) => setViewDensity(value as ViewDensity)}
              />

              {/* Show Shared Notes */}
              <Tooltip title="Toggle whether shared notes are included in list and search results">
                <Space>
                  <Switch
                    checked={showSharedNotes}
                    onChange={setShowSharedNotes}
                    disabled={isAdminViewAllMode}
                  />
                  <Text type="secondary">Show Shared Notes</Text>
                </Space>
              </Tooltip>
            </Space>
          </Col>

          <Col>
            <Space>
              {isSearchActive && (
                <Button icon={<ReloadOutlined />} onClick={handleClearSearch}>
                  Clear Search
                </Button>
              )}

              <Button
                type={isSearchActive ? 'primary' : 'default'}
                icon={<FilterOutlined />}
                onClick={handleOpenSearch}
              >
                Advanced
              </Button>

              <Button type="primary" icon={<PlusOutlined />} onClick={handleCreateNote}>
                New Note
              </Button>
            </Space>
          </Col>
        </Row>

        {/* Active Filters Display */}
        {(quickSearch || isSearchActive || showSharedNotes === false) && (
          <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid #f0f0f0' }}>
            <Space size={4} wrap>
              <Text type="secondary" style={{ fontSize: 12 }}>Active filters:</Text>

              {showSharedNotes === false && (
                <Tag
                  icon={<LockOutlined />}
                  closable
                  onClose={() => setShowSharedNotes(true)}
                >
                  Shared: OFF
                </Tag>
              )}

              {quickSearch && (
                <Tag closable onClose={() => setQuickSearch('')}>
                  Search: "{quickSearch}"
                </Tag>
              )}

              {isSearchActive && activeFilters.searchText && (
                <Tag>Text: "{activeFilters.searchText}"</Tag>
              )}

              {isSearchActive && activeFilters.topicIDs && activeFilters.topicIDs.length > 0 && (
                <Tag>{activeFilters.topicIDs.length} topic(s)</Tag>
              )}

              {isSearchActive && activeFilters.labelIDs && activeFilters.labelIDs.length > 0 && (
                <Tag>{activeFilters.labelIDs.length} label(s)</Tag>
              )}

              {isSearchActive && activeFilters.dateFrom && (
                <Tag>From: {new Date(activeFilters.dateFrom).toLocaleDateString()}</Tag>
              )}

              {isSearchActive && activeFilters.dateTo && (
                <Tag>To: {new Date(activeFilters.dateTo).toLocaleDateString()}</Tag>
              )}
            </Space>
          </div>
        )}
      </Card>

      {/* 3-Column Layout */}
      <Row gutter={0} style={{ height: 'calc(100vh - 250px)' }}>
        {/* Column 1: Topics List */}
        <Col
          span={6}
          style={{
            borderRight: '1px solid #f0f0f0',
            height: '100%',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column'
          }}
        >
          <div style={{
            padding: '12px 16px',
            borderBottom: '1px solid #f0f0f0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}>
            <Text>Topics ({sortedTopics.length})</Text>
            <Dropdown overlay={sortMenu} trigger={['click']}>
              <Button size="small" type="text" icon={<SortAscendingOutlined />}>
                {getSortLabel()}
              </Button>
            </Dropdown>
          </div>

          <div style={{ flex: 1, overflow: 'auto' }}>
            {sortedTopics.length > 0 ? (
              <List
                dataSource={sortedTopics}
                renderItem={(topic) => (
                  <List.Item
                    onClick={() => handleTopicClick(topic.topicID)}
                    style={{
                      cursor: 'pointer',
                      backgroundColor: selectedTopicId === topic.topicID ? '#e6f7ff' : 'transparent',
                      borderLeft: selectedTopicId === topic.topicID ? '3px solid #1890ff' : '3px solid transparent',
                      padding: viewDensity === 'compact' ? '8px 16px' : '12px 16px'
                    }}
                  >
                    <List.Item.Meta
                      avatar={
                        <Avatar
                          icon={<FolderOutlined />}
                          style={{ backgroundColor: '#1890ff' }}
                          size={viewDensity === 'compact' ? 'small' : 'default'}
                        />
                      }
                      title={
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Text style={{
                            fontWeight: selectedTopicId === topic.topicID ? 'bold' : 'normal',
                            fontSize: viewDensity === 'compact' ? 13 : 14
                          }}>
                            {topic.description}
                          </Text>
                          <Badge
                            count={topic.noteCount}
                            style={{ backgroundColor: selectedTopicId === topic.topicID ? '#1890ff' : '#999' }}
                          />
                        </div>
                      }
                      description={
                        viewDensity === 'comfortable' && topic.mostRecentDate && (
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            {dayjs(topic.mostRecentDate).fromNow()}
                          </Text>
                        )
                      }
                    />
                  </List.Item>
                )}
              />
            ) : (
              <Empty description="No topics with notes" style={{ marginTop: 60 }} />
            )}
          </div>
        </Col>

        {/* Column 2: Notes List for Selected Topic */}
        <Col
          span={6}
          style={{
            borderRight: '1px solid #f0f0f0',
            height: '100%',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column'
          }}
        >
          <div
            style={{
              padding: '12px 12px',
              borderBottom: '1px solid #f0f0f0',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}
          >
            <Text>
              {selectedTopic
                ? `${selectedTopic.description} (${notesForSelectedTopic.length})`
                : 'Select a topic'}
            </Text>

            <Button
              type="primary"
              size="small"
              icon={<PlusOutlined />}
              disabled={!selectedTopicId}
              onClick={handleCreateNoteInTopic}
            >
              New
            </Button>
          </div>

          <div style={{ flex: 1, overflow: 'auto' }}>
            {notesForSelectedTopic.length > 0 ? (
              <List
                dataSource={notesForSelectedTopic}
                renderItem={(note) => {
                  const preview = stripHtml(note.notes).substring(0, viewDensity === 'compact' ? 80 : 120)
                  const isSelected = selectedNoteId === note.notesID

                  return (
                    <List.Item
                      onClick={() => handleNoteClick(note.notesID)}
                      style={{
                        cursor: 'pointer',
                        backgroundColor: isSelected ? '#e6f7ff' : 'transparent',
                        borderLeft: isSelected ? '3px solid #1890ff' : '3px solid transparent',
                        padding: viewDensity === 'compact' ? '8px 16px' : '12px 16px'
                      }}
                    >
                      <List.Item.Meta
                        avatar={
                          <Avatar
                            icon={<FileTextOutlined />}
                            style={{ backgroundColor: note.labels?.[0]?.colorCode ?? '#52c41a' }}
                            size={viewDensity === 'compact' ? 'small' : 'default'}
                          />
                        }
                        title={
                          <div>
                            <Text
                              ellipsis
                              style={{
                                fontWeight: isSelected ? 'bold' : 'normal',
                                fontSize: viewDensity === 'compact' ? 13 : 14
                              }}
                            >
                              {preview || 'Empty note'}
                            </Text>

                            {note.labels && note.labels.length > 0 && (
                              <Tag
                                color={note.labels[0].colorCode ?? undefined}
                                style={{ marginLeft: 8, fontSize: 11 }}
                              >
                                {note.labels[0].labelName}
                              </Tag>
                            )}

                            <Tag
                              icon={note.isShared ? <ShareAltOutlined /> : <LockOutlined />}
                              color={note.isShared ? 'blue' : 'default'}
                              style={{ marginLeft: 8, fontSize: 11 }}
                            >
                              {note.isShared ? 'Shared' : 'Private'}
                            </Tag>
                          </div>
                        }
                        description={
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            {dayjs(note.modifiedDate).format('MMM D, YYYY h:mm A')}
                          </Text>
                        }
                      />
                    </List.Item>
                  )
                }}
              />
            ) : (
              <Empty
                description={selectedTopicId ? 'No notes in this topic' : 'Select a topic to view notes'}
                style={{ marginTop: 60 }}
              />
            )}
          </div>
        </Col>

        {/* Column 3: Note Preview */}
        <Col
          span={12}
          style={{
            height: '100%',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            backgroundColor: '#fafafa'
          }}
        >
          {selectedNote ? (
            <>
              <div
                style={{
                  padding: '16px',
                  borderBottom: '1px solid #f0f0f0',
                  backgroundColor: 'white'
                }}
              >
                <Space direction="vertical" size="small" style={{ width: '100%' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div style={{ flex: 1 }}>
                      <Space wrap>
                        {selectedNote.labels?.map(label => (
                          <Tag key={label.labelID} color={label.colorCode ?? undefined}>
                            {label.labelName}
                          </Tag>
                        ))}

                        <Tag
                          icon={selectedNote.isShared ? <ShareAltOutlined /> : <LockOutlined />}
                          color={selectedNote.isShared ? 'blue' : 'default'}
                        >
                          {selectedNote.isShared ? 'Shared' : 'Private'}
                        </Tag>
                      </Space>
                    </div>

                    <Button
                      type="primary"
                      icon={<EditOutlined />}
                      onClick={handleEditNote}
                      disabled={!selectedNote.canEdit}
                    >
                      Edit
                    </Button>

                    {!selectedNote.canEdit && (
                      <Tag color="orange" style={{ marginLeft: 8 }}>
                        Read-only
                      </Tag>
                    )}
                  </div>

                  {/* Attribution */}
                  <div>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      Created: {selectedNote.createdByFullName ?? selectedNote.createdByUsername ?? 'Unknown'} •{' '}
                      {dayjs(selectedNote.createdDate).format('MMM D, YYYY h:mm A')}
                    </Text>
                  </div>

                  <div>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      <CalendarOutlined /> Modified: {selectedNote.modifiedByFullName ?? selectedNote.modifiedByUsername ?? 'Unknown'} •{' '}
                      {dayjs(selectedNote.modifiedDate).format('MMM D, YYYY h:mm A')}
                    </Text>
                  </div>

                  {selectedNote.topics && selectedNote.topics.length > 0 && (
                    <div>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        <FolderOutlined /> Topics: {selectedNote.topics.map(t => t.description).join(', ')}
                      </Text>
                    </div>
                  )}

                  {/* Attachments */}
                  {existingAttachments && existingAttachments.length > 0 && (
                    <div>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        Attachments:{' '}
                        <Space size="small" wrap>
                          {existingAttachments.map(att => (
                            <span key={att.attachmentID}>
                              <DownloadOutlined
                                onClick={() => handleDownloadAttachment(att)}
                                style={{ marginRight: 4, cursor: 'pointer' }}
                              />
                              {att.fileName}
                            </span>
                          ))}
                        </Space>
                      </Text>
                    </div>
                  )}

                  {attachmentsLoading && (
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      Loading attachments…
                    </Text>
                  )}
                </Space>
              </div>

              <div style={{ flex: 1, overflow: 'auto', padding: '16px', backgroundColor: 'white' }}>
                <div dangerouslySetInnerHTML={{ __html: selectedNote.notes }} />
              </div>
            </>
          ) : (
            <Empty
              description="Select a note to view"
              style={{ marginTop: 100 }}
              image={Empty.PRESENTED_IMAGE_SIMPLE}
            />
          )}
        </Col>
      </Row>

      {/* Advanced Search Drawer */}
      <AdvancedSearchDrawer
        visible={searchDrawerVisible}
        onClose={() => setSearchDrawerVisible(false)}
        onSearch={handleSearch}
        allTopics={allTopics}
        initialValues={activeFilters}
      />
    </>
  )
}

// NOTE: AdvancedSearchDrawer is imported locally in your project structure.
// Keep this import at bottom to avoid circular import patterns in some bundlers.
import AdvancedSearchDrawer from './AdvancedSearchDrawer'