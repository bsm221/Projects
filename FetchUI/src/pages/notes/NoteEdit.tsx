// =============================================
// src/pages/notes/NoteEdit.tsx
// PATCHED: Edit screen matches Create layout + includes Created/Modified attribution
// - 2-column layout (left form, right sticky panel)
// - Actions (Save/Delete/Cancel) in sticky panel (small buttons)
// - Attachments in sticky panel (existing + add new)
// - Dynamic editor height (responsive, clamped)
// - Auto-focus editor after load (only if editable)
// - Info card: Created By / Modified By + dates
// =============================================
import { useEffect, useMemo, useRef, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/auth'
import { useUiStore } from '../../store/ui'
import { Card,  Button,  Form,  Select,  Space,  Typography,  Divider,  message,  Row,  Col,  Spin,  Popconfirm,
  Tag,  Modal,  Input,  ColorPicker,  Segmented,  Tooltip} from 'antd'
import type { Color } from 'antd/es/color-picker'
import { SaveOutlined,  CloseOutlined,  DeleteOutlined,  ArrowLeftOutlined,  PaperClipOutlined,  DownloadOutlined,  PlusOutlined,  FolderOutlined,  TagsOutlined,
  BgColorsOutlined,  ShareAltOutlined,  LockOutlined,  CalendarOutlined,  UserOutlined} from '@ant-design/icons'
import ReactQuill from 'react-quill'
import 'react-quill/dist/quill.snow.css'

import { notesApi } from '../../api/notes'
import { topicsApi } from '../../api/topics'
import { labelsApi } from '../../api/labels'
import { attachmentsApi, downloadBlob } from '../../api/attachment'
import type {
  NoteDetailsDto,
  TopicDto,
  LabelDto,
  AttachmentDto,
  UpdateNoteDto,
  CreateTopicDto,
  CreateLabelDto
} from '../../types'
import { formatFileSize, getFileIcon } from '../../types'
import dayjs from 'dayjs'

const { Title, Text } = Typography
const { TextArea } = Input

const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10MB
const PRESET_COLORS = [
  '#f5222d', '#fa541c', '#fa8c16', '#faad14', '#fadb14',
  '#a0d911', '#52c41a', '#13c2c2', '#1890ff', '#2f54eb',
  '#722ed1', '#eb2f96', '#666666', '#999999', '#cccccc'
]

// ✅ Dynamic editor height (taller + responsive, clamped)
const useEditorHeight = () => {
  const [height, setHeight] = useState(330)

  useEffect(() => {
    const update = () => {
      const vh = window.innerHeight
      const calculated = Math.floor(vh * 0.40)
      setHeight(Math.min(460, Math.max(250, calculated)))
    }

    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])

  return height
}

export default function NoteEdit() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const editorHeight = useEditorHeight()

  const user = useAuthStore((s) => s.user)
  const adminViewAllNotes = useUiStore((s) => s.adminViewAllNotes)
  const adminViewAllMode = useMemo(
    () => !!user?.isAdmin && adminViewAllNotes,
    [user?.isAdmin, adminViewAllNotes]
  )

  // Data state
  const [note, setNote] = useState<NoteDetailsDto | null>(null)
  const [topics, setTopics] = useState<TopicDto[]>([])
  const [labels, setLabels] = useState<LabelDto[]>([])
  const [existingAttachments, setExistingAttachments] = useState<AttachmentDto[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  // Form state
  const [noteContent, setNoteContent] = useState('')
  const [selectedTopics, setSelectedTopics] = useState<number[]>([])
  const [selectedLabels, setSelectedLabels] = useState<number[]>([])
  const [isShared, setIsShared] = useState(false)

  const [newFiles, setNewFiles] = useState<File[]>([])
  const fileInputRef = useRef<HTMLInputElement>(null)

  // ✅ Auto-focus editor
  const quillRef = useRef<any>(null)

  // Quick create modals
  const [topicModalVisible, setTopicModalVisible] = useState(false)
  const [labelModalVisible, setLabelModalVisible] = useState(false)
  const [creatingTopic, setCreatingTopic] = useState(false)
  const [creatingLabel, setCreatingLabel] = useState(false)
  const [topicForm] = Form.useForm()
  const [labelForm] = Form.useForm()
  const [selectedColor, setSelectedColor] = useState<string>('#1890ff')

  const canShare = selectedTopics.length > 0

  useEffect(() => {
    loadAll()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, adminViewAllMode])

  // If topics are cleared while Shared is ON, auto-revert to Private
  useEffect(() => {
    if (!canShare && isShared) {
      setIsShared(false)
      message.warning('Select at least one topic before sharing.')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTopics])

  // ✅ Auto-focus after note loads (only when editable and no modal is open)
  useEffect(() => {
    if (loading) return
    if (!note) return
    if (note.canEdit === false) return
    if (topicModalVisible || labelModalVisible) return

    const t = window.setTimeout(() => {
      quillRef.current?.getEditor?.().focus?.()
    }, 150)

    return () => window.clearTimeout(t)
  }, [loading, note?.notesID, note?.canEdit, topicModalVisible, labelModalVisible])

  const loadAll = async () => {
    if (!id) return
    setLoading(true)
    try {
      const noteId = parseInt(id, 10)
      const [noteData, topicsData, labelsData, attachData] = await Promise.all([
        notesApi.getDetails(noteId, { adminViewAllMode }),
        topicsApi.getAll(),
        labelsApi.getAll(),
        attachmentsApi.getByNote(noteId)
      ])

      setNote(noteData)

      // If API says read-only, bounce out
      if (noteData.canEdit === false) {
        message.warning('This note is read-only.')
        navigate('/notes')
        return
      }

      setNoteContent(noteData.notes)
      setIsShared(!!noteData.isShared)

      setTopics(topicsData)
      setLabels(labelsData)
      setExistingAttachments(Array.isArray(attachData) ? attachData : [])

      const topicIds = [...new Set((noteData.topics ?? []).map(m => m.topicID).filter(Boolean))]
      const labelIds = [...new Set((noteData.labels ?? []).map(m => m.labelID).filter(Boolean))]
      setSelectedTopics(topicIds)
      setSelectedLabels(labelIds)
    } catch (error) {
      message.error('Failed to load note')
      console.error('Error loading note:', error)
    } finally {
      setLoading(false)
    }
  }

  const loadTopicsAndLabels = async () => {
    try {
      const [topicsData, labelsData] = await Promise.all([
        topicsApi.getAll(),
        labelsApi.getAll()
      ])
      setTopics(topicsData)
      setLabels(labelsData)
    } catch (error) {
      console.error('Error reloading topics/labels:', error)
    }
  }

  // Quick create topic
  const handleCreateTopic = async (values: any) => {
    setCreatingTopic(true)
    try {
      const createDto: CreateTopicDto = {
        description: values.description,
        notes: values.notes,
        parentTopicIDs: values.parentTopicIDs ?? []
      }
      const newTopic = await topicsApi.create(createDto)
      message.success('Topic created!')
      await loadTopicsAndLabels()
      setSelectedTopics(prev => [...prev, newTopic.topicID])
      setTopicModalVisible(false)
      topicForm.resetFields()
    } catch (error) {
      message.error('Failed to create topic')
      console.error('Error creating topic:', error)
    } finally {
      setCreatingTopic(false)
    }
  }

  // Quick create label
  const handleCreateLabel = async (values: any) => {
    setCreatingLabel(true)
    try {
      const createDto: CreateLabelDto = {
        labelName: values.labelName,
        description: values.description,
        colorCode: selectedColor
      }
      const newLabel = await labelsApi.create(createDto)
      message.success('Label created!')
      await loadTopicsAndLabels()
      setSelectedLabels(prev => [...prev, newLabel.labelID])
      setLabelModalVisible(false)
      labelForm.resetFields()
      setSelectedColor('#1890ff')
    } catch (error) {
      message.error('Failed to create label')
      console.error('Error creating label:', error)
    } finally {
      setCreatingLabel(false)
    }
  }

  const handleSave = async () => {
    if (!id || !noteContent.trim()) {
      message.warning('Please enter note content')
      return
    }

    // Enforce share rule
    if (isShared && selectedTopics.length === 0) {
      message.warning('A note must have at least one topic before it can be shared.')
      return
    }

    setSaving(true)
    try {
      const updateDto: UpdateNoteDto = {
        notes: noteContent,
        topicIds: selectedTopics,
        labelIds: selectedLabels,
        isShared
      }

      await notesApi.update(parseInt(id, 10), updateDto, { adminViewAllMode })

      if (newFiles.length > 0) {
        await attachmentsApi.uploadFiles(parseInt(id, 10), newFiles, { adminViewAllMode })
        setNewFiles([])
      }

      message.success('Note updated successfully!')
      navigate('/notes')
    } catch (error) {
      message.error('Failed to update note')
      console.error('Error updating note:', error)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!id || !note) return
    if (!note.canDelete) {
      message.warning('You do not have permission to delete this note.')
      return
    }
    try {
      await notesApi.delete(parseInt(id, 10))
      message.success('Note deleted')
      navigate('/notes')
    } catch {
      message.error('Failed to delete note')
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

  const handleDeleteAttachment = async (attId: number) => {
    if (!note?.canEdit) {
      message.warning('This note is read-only.')
      return
    }

    try {
      await attachmentsApi.delete(attId, { adminViewAllMode })
      setExistingAttachments(prev => prev.filter(a => a.attachmentID !== attId))
      message.success('Attachment deleted')
    } catch {
      message.error('Failed to delete attachment')
    }
  }

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    const valid = files.filter(f => {
      if (f.size > MAX_FILE_SIZE) {
        message.warning(`${f.name} exceeds 10MB limit`)
        return false
      }
      return true
    })
    setNewFiles(prev => [...prev, ...valid])
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const removeNewFile = (index: number) => {
    setNewFiles(prev => prev.filter((_, i) => i !== index))
  }

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '100px 0' }}>
        <Spin size="large" />
        <div style={{ marginTop: 16 }}>Loading note...</div>
      </div>
    )
  }

  if (!note) {
    return (
      <Card>
        <Text type="danger">Note not found</Text>
        <div style={{ marginTop: 16 }}>
          <Button onClick={() => navigate('/notes')}>Back to Notes</Button>
        </div>
      </Card>
    )
  }

  const createdBy = note.createdByFullName ?? note.createdByUsername ?? 'Unknown'
  const modifiedBy = note.modifiedByFullName ?? note.modifiedByUsername ?? 'Unknown'

  return (
    <>
      {/* Header */}
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/notes')}>
          Back to Notes
        </Button>
        <Text type="secondary">
          Last modified: {dayjs(note.modifiedDate).format('MMM D, YYYY h:mm A')}
        </Text>
      </div>

      <Card
        title={
          <Space>
            <Title level={3} style={{ margin: 0 }}>Edit Note</Title>
            <Tag icon={isShared ? <ShareAltOutlined /> : <LockOutlined />} color={isShared ? 'blue' : 'default'}>
              {isShared ? 'Shared' : 'Private'}
            </Tag>
          </Space>
        }
      >
        <Row gutter={16}>
          {/* LEFT: form content (matches Create) */}
          <Col xs={24} lg={20}>
            <Form layout="vertical">
              {/* Visibility */}
              <Space direction="horizontal" style={{ width: '100%' }}>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  <UserOutlined /> Created: {createdBy}
                </Text>
                <Text type="secondary" style={{ fontSize: 12, marginLeft: 18 }}>
                  <CalendarOutlined /> {dayjs(note.createdDate).format('MMM D, YYYY h:mm A')}
                </Text>

                <Text type="secondary" style={{ fontSize: 12 }}>
                  <UserOutlined /> Modified: {modifiedBy}
                </Text>
                <Text type="secondary" style={{ fontSize: 12, marginLeft: 18 }}>
                  <CalendarOutlined /> {dayjs(note.modifiedDate).format('MMM D, YYYY h:mm A')}
                </Text>
              </Space>
              <Divider style={{ margin: '8px 0' }} />

              <Space direction="horizontal" style={{ width: '100%' }}>
                <Text strong>Visibility</Text>
                <Tooltip title={!canShare ? 'Select at least one topic to share' : ''}>
                  <Segmented
                    options={[
                      { label: 'Private', value: false, icon: <LockOutlined /> },
                      { label: 'Shared', value: true, icon: <ShareAltOutlined />, disabled: !canShare }
                    ]}
                    value={isShared}
                    onChange={(v) => {
                      const next = v as boolean
                      if (next && !canShare) {
                        message.warning('Select at least one topic before sharing.')
                        return
                      }
                      setIsShared(next)
                    }}
                  />
                </Tooltip>
                {!canShare && (
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    To share a note, assign at least one topic.
                  </Text>
                )}
                
              </Space>

              <Divider style={{ margin: '16px 0' }} />

              {/* Topics & Labels */}
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item
                    label={
                      <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                        <span>Topics</span>
                        <Button
                          type="link"
                          size="small"
                          icon={<PlusOutlined />}
                          onClick={() => setTopicModalVisible(true)}
                          style={{ padding: 0, height: 'auto' }}
                        >
                          New Topic
                        </Button>
                      </div>
                    }
                  >
                    <Select
                      mode="multiple"
                      placeholder="Select topics..."
                      value={selectedTopics}
                      onChange={setSelectedTopics}
                      options={topics.map(t => ({ value: t.topicID, label: t.description }))}
                      allowClear
                      showSearch
                      filterOption={(input, option) =>
                        ((option?.label as string) ?? '').toLowerCase().includes(input.toLowerCase())
                      }
                    />
                  </Form.Item>
                </Col>

                <Col span={12}>
                  <Form.Item
                    label={
                      <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                        <span>Labels</span>
                        <Button
                          type="link"
                          size="small"
                          icon={<PlusOutlined />}
                          onClick={() => setLabelModalVisible(true)}
                          style={{ padding: 0, height: 'auto' }}
                        >
                          New Label
                        </Button>
                      </div>
                    }
                  >
                    <Select
                      mode="multiple"
                      placeholder="Select labels..."
                      value={selectedLabels}
                      onChange={setSelectedLabels}
                      options={labels.map(l => ({ value: l.labelID, label: l.labelName }))}
                      allowClear
                      showSearch
                      filterOption={(input, option) =>
                        ((option?.label as string) ?? '').toLowerCase().includes(input.toLowerCase())
                      }
                    />
                  </Form.Item>
                </Col>
              </Row>

              {/* Editor (dynamic height) */}
              <Divider style={{ margin: '12px 0' }} />
              <Form.Item label="Note Content" required style={{ marginBottom: 5 }}>
                <ReactQuill
                  ref={quillRef}
                  theme="snow"
                  value={noteContent}
                  onChange={setNoteContent}
                  style={{ height: editorHeight, marginBottom: 26 }}
                  modules={{
                    toolbar: [
                      [{ header: [1, 2, 3, false] }],
                      ['bold', 'italic', 'underline', 'strike'],
                      [{ color: [] }, { background: [] }],
                      [{ list: 'ordered' }, { list: 'bullet' }],
                      ['link', 'blockquote', 'code-block'],
                      ['clean']
                    ]
                  }}
                />
              </Form.Item>
            </Form>
          </Col>

          {/* RIGHT: sticky panel */}
          <Col xs={24} lg={4}>
            <div style={{ position: 'sticky', top: 12 }}>
              {/* Actions */}
              <Card size="small" title="Actions" style={{ marginBottom: 12 }}>
                <Space direction="vertical" style={{ width: '100%' }}>
                  <Button
                    size="small"
                    type="primary"
                    icon={<SaveOutlined />}
                    loading={saving}
                    onClick={handleSave}
                    disabled={!note.canEdit}
                    block
                  >
                    Save Changes
                  </Button>

                  <Popconfirm
                    title="Delete this note?"
                    description="This action cannot be undone."
                    onConfirm={handleDelete}
                    okText="Delete"
                    okButtonProps={{ danger: true }}
                    cancelText="Cancel"
                    disabled={!note.canDelete}
                  >
                    <Button
                      size="small"
                      danger
                      icon={<DeleteOutlined />}
                      disabled={!note.canDelete}
                      block
                    >
                      Delete Note
                    </Button>
                  </Popconfirm>

                  <Button
                    size="small"
                    icon={<CloseOutlined />}
                    onClick={() => navigate('/notes')}
                    block
                  >
                    Cancel
                  </Button>
                </Space>
              </Card>

              {/* Attachments */}
              <Card size="small" title={`Attachments (${existingAttachments.length})`}>
                {existingAttachments.length > 0 && (
                  <div style={{ maxHeight: 220, overflow: 'auto', marginBottom: 12 }}>
                    {existingAttachments.map(att => (
                      <div
                        key={att.attachmentID}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '8px 8px',
                          background: '#fafafa',
                          borderRadius: 6,
                          marginBottom: 8
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <Text ellipsis style={{ maxWidth: 165, display: 'block' }}>
                            {getFileIcon(att.fileType) === 'file-pdf' ? '📄 ' :
                              getFileIcon(att.fileType) === 'file-word' ? '📝 ' :
                                getFileIcon(att.fileType) === 'file-excel' ? '📊 ' :
                                  getFileIcon(att.fileType) === 'file-image' ? '🖼️ ' : '📎 '}
                            {att.fileName}
                          </Text>
                          <Text type="secondary" style={{ fontSize: 11 }}>
                            {formatFileSize(att.fileSize)} • {dayjs(att.createdDate).format('MMM D')}
                          </Text>
                        </div>

                        <Space size={4}>
                          <Button
                            size="small"
                            icon={<DownloadOutlined />}
                            onClick={() => handleDownloadAttachment(att)}
                          />
                          <Popconfirm
                            title="Delete this attachment?"
                            onConfirm={() => handleDeleteAttachment(att.attachmentID)}
                            okText="Delete"
                            okButtonProps={{ danger: true }}
                            disabled={!note.canEdit}
                          >
                            <Button
                              size="small"
                              danger
                              icon={<DeleteOutlined />}
                              disabled={!note.canEdit}
                            />
                          </Popconfirm>
                        </Space>
                      </div>
                    ))}
                  </div>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  style={{ display: 'none' }}
                  onChange={handleFileSelect}
                />

                <Button
                  size="small"
                  icon={<PaperClipOutlined />}
                  onClick={() => fileInputRef.current?.click()}
                  disabled={!note.canEdit}
                  block
                >
                  Add Files (max 10MB)
                </Button>

                {newFiles.length > 0 && (
                  <div style={{ marginTop: 12 }}>
                    <Text strong style={{ display: 'block', marginBottom: 8 }}>
                      New files ({newFiles.length})
                    </Text>
                    <div style={{ maxHeight: 180, overflow: 'auto' }}>
                      {newFiles.map((file, index) => (
                        <div
                          key={`${file.name}-${index}`}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '6px 8px',
                            background: '#e6f7ff',
                            borderRadius: 6,
                            marginBottom: 6
                          }}
                        >
                          <div style={{ minWidth: 0 }}>
                            <Text ellipsis style={{ maxWidth: 170, display: 'block' }}>{file.name}</Text>
                            <Text type="secondary" style={{ fontSize: 11 }}>
                              {formatFileSize(file.size)}
                            </Text>
                          </div>
                          <Button size="small" danger onClick={() => removeNewFile(index)}>
                            Remove
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </Card>
            </div>
          </Col>
        </Row>
      </Card>

      {/* Quick Create Topic Modal */}
      <Modal
        title={
          <Space>
            <FolderOutlined />
            <span>Quick Create Topic</span>
          </Space>
        }
        open={topicModalVisible}
        onCancel={() => {
          setTopicModalVisible(false)
          topicForm.resetFields()
        }}
        footer={null}
        width={500}
      >
        <Form
          form={topicForm}
          layout="vertical"
          onFinish={handleCreateTopic}
          style={{ marginTop: 16 }}
        >
          <Form.Item
            name="description"
            label="Topic Name"
            rules={[
              { required: true, message: 'Please enter a topic name' },
              { max: 100, message: 'Topic name must be 100 characters or less' }
            ]}
          >
            <Input placeholder="e.g., Project Planning, Team Meetings" maxLength={100} autoFocus />
          </Form.Item>

          <Form.Item
            name="parentTopicIDs"
            label="Parent Topics (Optional)"
            tooltip="Select one or more parent topics to create a hierarchy"
          >
            <Select
              mode="multiple"
              placeholder="None (root topic)"
              allowClear
              showSearch
              filterOption={(input, option) =>
                ((option?.label as string) ?? '').toLowerCase().includes(input.toLowerCase())
              }
              options={topics.map(t => ({ value: t.topicID, label: t.description }))}
              maxTagCount="responsive"
            />
          </Form.Item>

          <Form.Item name="notes" label="Notes (Optional)">
            <TextArea placeholder="Add description or guidelines..." rows={3} maxLength={500} />
          </Form.Item>

          <Form.Item style={{ marginBottom: 0, marginTop: 16 }}>
            <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
              <Button onClick={() => {
                setTopicModalVisible(false)
                topicForm.resetFields()
              }}>
                Cancel
              </Button>
              <Button type="primary" htmlType="submit" loading={creatingTopic}>
                Create & Add to Note
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* Quick Create Label Modal */}
      <Modal
        title={
          <Space>
            <TagsOutlined />
            <span>Quick Create Label</span>
          </Space>
        }
        open={labelModalVisible}
        onCancel={() => {
          setLabelModalVisible(false)
          labelForm.resetFields()
          setSelectedColor('#1890ff')
        }}
        footer={null}
        width={500}
      >
        <Form
          form={labelForm}
          layout="vertical"
          onFinish={handleCreateLabel}
          style={{ marginTop: 16 }}
        >
          <Form.Item
            name="labelName"
            label="Label Name"
            rules={[
              { required: true, message: 'Please enter a label name' },
              { max: 50, message: 'Label name must be 50 characters or less' }
            ]}
          >
            <Input placeholder="e.g., Urgent, In Progress" maxLength={50} autoFocus />
          </Form.Item>

          <Form.Item
            label={
              <Space>
                <BgColorsOutlined />
                <span>Color</span>
              </Space>
            }
          >
            <ColorPicker
              value={selectedColor}
              onChange={(color: Color) => setSelectedColor(color.toHexString())}
              presets={[{ label: 'Recommended', colors: PRESET_COLORS }]}
              showText
            />
          </Form.Item>

          <Form.Item name="description" label="Description (Optional)">
            <TextArea placeholder="Add usage guidelines..." rows={2} maxLength={200} />
          </Form.Item>

          <Form.Item style={{ marginBottom: 0, marginTop: 16 }}>
            <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
              <Button onClick={() => {
                setLabelModalVisible(false)
                labelForm.resetFields()
                setSelectedColor('#1890ff')
              }}>
                Cancel
              </Button>
              <Button type="primary" htmlType="submit" loading={creatingLabel}>
                Create & Add to Note
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </>
  )
}