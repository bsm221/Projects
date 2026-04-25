import { useState, useRef, useEffect, useMemo } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Card,  Button,  Form,  Select,  Space,  Typography,  Divider,  message,  Row,  Col,  Modal,  Input,  ColorPicker,  Tag,  Segmented,  Tooltip} from 'antd'
import type { Color } from 'antd/es/color-picker'
import { SaveOutlined,  CloseOutlined,  ArrowLeftOutlined,  PaperClipOutlined,  PlusOutlined,  FolderOutlined,  TagsOutlined,  BgColorsOutlined,  ShareAltOutlined,  LockOutlined} from '@ant-design/icons'
import ReactQuill from 'react-quill'
import 'react-quill/dist/quill.snow.css'

import { notesApi } from '../../api/notes'
import { topicsApi } from '../../api/topics'
import { labelsApi } from '../../api/labels'
import { attachmentsApi } from '../../api/attachment'

import type { TopicDto, LabelDto, CreateNoteDto, CreateTopicDto, CreateLabelDto } from '../../types'
import { useAuthStore } from '../../store/auth'
import { useUiStore } from '../../store/ui'

const { Title, Text } = Typography
const { TextArea } = Input

const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10MB
const PRESET_COLORS = [
  '#f5222d', '#fa541c', '#fa8c16', '#faad14', '#fadb14',
  '#a0d911', '#52c41a', '#13c2c2', '#1890ff', '#2f54eb',
  '#722ed1', '#eb2f96', '#666666', '#999999', '#cccccc'
]

// ✅ Compact editor sizing (tweak as desired)
const EDITOR_HEIGHT = 330
const EDITOR_MARGIN_BOTTOM = 26

export default function NoteCreate() {
  const navigate = useNavigate()
  const location = useLocation()

  const user = useAuthStore((s) => s.user)
  const adminViewAllNotes = useUiStore((s) => s.adminViewAllNotes)

  const adminViewAllMode = useMemo(
    () => !!user?.isAdmin && adminViewAllNotes,
    [user?.isAdmin, adminViewAllNotes]
  )

  // Parse topicId from query string: /notes/create?topicId=123
  const preselectedTopicId = useMemo(() => {
    const params = new URLSearchParams(location.search)
    const raw = params.get('topicId')
    const parsed = raw ? parseInt(raw, 10) : NaN
    return Number.isFinite(parsed) ? parsed : null
  }, [location.search])

  // Data state
  const [topics, setTopics] = useState<TopicDto[]>([])
  const [labels, setLabels] = useState<LabelDto[]>([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)

  // Form state
  const [noteContent, setNoteContent] = useState('')
  const [selectedTopics, setSelectedTopics] = useState<number[]>([])
  const [selectedLabels, setSelectedLabels] = useState<number[]>([])

  const [files, setFiles] = useState<File[]>([])
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Visibility
  const [isShared, setIsShared] = useState(false)
  const canShare = selectedTopics.length > 0

  // Quick create modals
  const [topicModalVisible, setTopicModalVisible] = useState(false)
  const [labelModalVisible, setLabelModalVisible] = useState(false)
  const [creatingTopic, setCreatingTopic] = useState(false)
  const [creatingLabel, setCreatingLabel] = useState(false)
  const [topicForm] = Form.useForm()
  const [labelForm] = Form.useForm()
  const [selectedColor, setSelectedColor] = useState<string>('#1890ff')

  useEffect(() => {
    loadData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preselectedTopicId])

  // If topics are cleared while Shared is ON, auto-revert to Private
  useEffect(() => {
    if (!canShare && isShared) {
      setIsShared(false)
      message.warning('Select at least one topic before sharing.')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTopics])

  const loadData = async () => {
    setLoading(true)
    try {
      const [topicsData, labelsData] = await Promise.all([
        topicsApi.getAll(),
        labelsApi.getAll()
      ])

      setTopics(topicsData)
      setLabels(labelsData)

      // ✅ Preselect topic if passed via URL
      if (preselectedTopicId && topicsData.some(t => t.topicID === preselectedTopicId)) {
        setSelectedTopics([preselectedTopicId])
      }
    } catch (error) {
      message.error('Failed to load topics and labels')
      console.error('Error loading data:', error)
    } finally {
      setLoading(false)
    }
  }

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

      await loadData()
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

      await loadData()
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
    if (!noteContent.trim()) {
      message.warning('Please enter note content')
      return
    }

    // Shared requires 1+ topic
    if (isShared && selectedTopics.length === 0) {
      message.warning('A note must have at least one topic before it can be shared.')
      return
    }

    setSaving(true)
    try {
      const createDto: CreateNoteDto = {
        notes: noteContent,
        topicIds: selectedTopics,
        labelIds: selectedLabels,
        isShared
      }

      const created = await notesApi.create(createDto)

      if (files.length > 0) {
        await attachmentsApi.uploadFiles(created.notesID, files, { adminViewAllMode })
      }

      message.success('Note created successfully!')
      navigate('/notes')
    } catch (error) {
      message.error('Failed to create note')
      console.error('Error creating note:', error)
    } finally {
      setSaving(false)
    }
  }

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files ?? [])
    const valid = selectedFiles.filter(f => {
      if (f.size > MAX_FILE_SIZE) {
        message.warning(`${f.name} exceeds 10MB limit`)
        return false
      }
      return true
    })

    setFiles(prev => [...prev, ...valid])
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const removeFile = (index: number) => {
    setFiles(prev => prev.filter((_, i) => i !== index))
  }

  return (
    <>
      {/* Header */}
      <div style={{ marginBottom: 16 }}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/notes')}>
          Back to Notes
        </Button>
      </div>

      <Card
        title={
          <Space>
            <Title level={3} style={{ margin: 0 }}>New</Title>
            <Tag icon={isShared ? <ShareAltOutlined /> : <LockOutlined />} color={isShared ? 'blue' : 'default'}>
              {isShared ? 'Shared' : 'Private'}
            </Tag>
          </Space>
        }
      >
        <Row gutter={16}>
          {/* LEFT: form content */}
          <Col xs={24} lg={20}>
            <Form layout="vertical">
              {/* Visibility */}
              <Space direction="vertical" style={{ width: '100%' }}>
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
                      loading={loading}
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
                      loading={loading}
                      allowClear
                      showSearch
                      filterOption={(input, option) =>
                        ((option?.label as string) ?? '').toLowerCase().includes(input.toLowerCase())
                      }
                    />
                  </Form.Item>
                </Col>
              </Row>

              {/* Editor (compact) */}
              <Divider style={{ margin: '12px 0' }} />
              <Form.Item label="Note Content" required style={{ marginBottom: 5 }}>
                <ReactQuill
                  theme="snow"
                  value={noteContent}
                  onChange={setNoteContent}
                  style={{ height: EDITOR_HEIGHT, marginBottom: EDITOR_MARGIN_BOTTOM }}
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

          {/* RIGHT: sticky actions + attachments */}
          <Col xs={24} lg={4}>
            <div style={{ position: 'sticky', top: 12 }}>
              <Card size="small" title="Actions" style={{ marginBottom: 12 }}>
                <Space direction="vertical" style={{ width: '100%' }}>
                  <Button
                    type="primary"
                    icon={<SaveOutlined />}
                    loading={saving}
                    onClick={handleSave}
                    block
                  >
                    Create Note
                  </Button>
                  <Button
                    icon={<CloseOutlined />}
                    onClick={() => navigate('/notes')}
                    block
                  >
                    Cancel
                  </Button>
                </Space>
              </Card>

              <Card size="small" title="Attachments">
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  style={{ display: 'none' }}
                  onChange={handleFileSelect}
                />

                <Button
                  icon={<PaperClipOutlined />}
                  onClick={() => fileInputRef.current?.click()}
                  block
                >
                  Add Files (max 10MB each)
                </Button>

                {files.length > 0 && (
                  <div style={{ marginTop: 12 }}>
                    <Text strong style={{ display: 'block', marginBottom: 8 }}>
                      Files ({files.length})
                    </Text>

                    <div style={{ maxHeight: 200, overflow: 'auto' }}>
                      {files.map((file, index) => (
                        <div
                          key={`${file.name}-${index}`}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '6px 8px',
                            background: '#f5f5f5',
                            borderRadius: 4,
                            marginBottom: 6
                          }}
                        >
                          <div style={{ minWidth: 0 }}>
                            <Text ellipsis style={{ maxWidth: 150, display: 'block' }}>
                              {file.name}
                            </Text>
                            <Text type="secondary" style={{ fontSize: 11 }}>
                              {(file.size / 1024).toFixed(1)} KB
                            </Text>
                          </div>

                          <Button size="small" danger onClick={() => removeFile(index)}>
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