// =============================================
// src/pages/topics/TopicsList.tsx
// UPDATED: Added search functionality
// =============================================
import { useEffect, useState } from 'react'
import {
  Card, Table, Button, Space, message, Modal, Form, Input,
  Select, Popconfirm, Typography, Tag, Tooltip, Empty
} from 'antd'
import {
  PlusOutlined, EditOutlined, DeleteOutlined, FolderOutlined,
  ReloadOutlined, SearchOutlined, CloseCircleOutlined
} from '@ant-design/icons'
import { topicsApi } from '../../api/topics'
import type { TopicWithRelationsDto, CreateTopicDto, UpdateTopicDto } from '../../types'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'

const { Title, Text, Paragraph } = Typography
const { TextArea } = Input
const { Search } = Input

export default function TopicsList() {
  const [topics, setTopics] = useState<TopicWithRelationsDto[]>([])
  const [filteredTopics, setFilteredTopics] = useState<TopicWithRelationsDto[]>([])
  const [loading, setLoading] = useState(true)
  const [modalVisible, setModalVisible] = useState(false)
  const [editingTopic, setEditingTopic] = useState<TopicWithRelationsDto | null>(null)
  const [saving, setSaving] = useState(false)
  const [searchText, setSearchText] = useState('')
  const [form] = Form.useForm()

  useEffect(() => {
    loadTopics()
  }, [])

  useEffect(() => {
    // Filter topics when search text changes
    if (!searchText.trim()) {
      setFilteredTopics(topics)
    } else {
      const searchLower = searchText.toLowerCase()
      const filtered = topics.filter(topic => {
        // Search in topic description
        const matchesDescription = topic.description?.toLowerCase().includes(searchLower)
        
        // Search in topic notes
        const matchesNotes = topic.notes?.toLowerCase().includes(searchLower)
        
        // Search in parent topic names
        const parentNames = getParentTopicNames(topic.parentTopicIDs).join(' ').toLowerCase()
        const matchesParents = parentNames.includes(searchLower)
        
        return matchesDescription || matchesNotes || matchesParents
      })
      setFilteredTopics(filtered)
    }
  }, [searchText, topics])

  const loadTopics = async () => {
    setLoading(true)
    try {
      const data = await topicsApi.getAllWithRelations()
      setTopics(data)
      setFilteredTopics(data)
      console.log(`✅ Loaded ${data.length} topics with relations`)
    } catch (error) {
      message.error('Failed to load topics')
      console.error('Error loading topics:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleSearch = (value: string) => {
    setSearchText(value)
  }

  const handleClearSearch = () => {
    setSearchText('')
  }

  const openCreateModal = () => {
    setEditingTopic(null)
    form.resetFields()
    setModalVisible(true)
  }

  const openEditModal = (topic: TopicWithRelationsDto) => {
    setEditingTopic(topic)
    
    console.log('Editing topic:', topic)
    console.log('Parent topic IDs:', topic.parentTopicIDs)
    
    form.setFieldsValue({
      description: topic.description,
      notes: topic.notes,
      parentTopicIDs: topic.parentTopicIDs || []
    })
    setModalVisible(true)
  }

  const handleSubmit = async (values: any) => {
    setSaving(true)
    try {
      if (editingTopic) {
        const updateDto: UpdateTopicDto = {
          description: values.description,
          notes: values.notes,
          parentTopicIDs: values.parentTopicIDs || []
        }
        console.log('Updating topic with:', updateDto)
        await topicsApi.update(editingTopic.topicID, updateDto)
        message.success('Topic updated successfully!')
      } else {
        const createDto: CreateTopicDto = {
          description: values.description,
          notes: values.notes,
          parentTopicIDs: values.parentTopicIDs || []
        }
        console.log('Creating topic with:', createDto)
        await topicsApi.create(createDto)
        message.success('Topic created successfully!')
      }
      setModalVisible(false)
      form.resetFields()
      loadTopics()
    } catch (error) {
      message.error(editingTopic ? 'Failed to update topic' : 'Failed to create topic')
      console.error('Error saving topic:', error)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (topicId: number) => {
    try {
      await topicsApi.delete(topicId)
      message.success('Topic deleted')
      setTopics(prev => prev.filter(t => t.topicID !== topicId))
    } catch (error: any) {
      if (error.response?.status === 409 || error.response?.data?.includes('REFERENCE')) {
        message.error('Cannot delete topic - it is being used by notes or has child topics')
      } else {
        message.error('Failed to delete topic')
      }
      console.error('Error deleting topic:', error)
    }
  }

  const getAvailableParents = (): TopicWithRelationsDto[] => {
    if (editingTopic) {
      return topics.filter(t => t.topicID !== editingTopic.topicID)
    }
    return topics
  }

  const getParentTopicNames = (parentTopicIDs: number[] | undefined): string[] => {
    if (!parentTopicIDs || parentTopicIDs.length === 0) return []
    return parentTopicIDs
      .map(id => topics.find(t => t.topicID === id)?.description)
      .filter((name): name is string => !!name)
  }

  const columns: ColumnsType<TopicWithRelationsDto> = [
    {
      title: 'Topic',
      dataIndex: 'description',
      key: 'description',
      render: (text, record) => (
        <Space direction="vertical" size={2}>
          <Space>
            <FolderOutlined style={{ color: '#1890ff' }} />
            <Text strong>{text}</Text>
          </Space>
          {record.parentTopicIDs && record.parentTopicIDs.length > 0 && (
            <div style={{ marginLeft: 24 }}>
              {getParentTopicNames(record.parentTopicIDs).map((parentName, idx) => (
                <Tag key={idx} color="blue" style={{ fontSize: 11, marginTop: 2 }}>
                  Parent: {parentName}
                </Tag>
              ))}
            </div>
          )}
        </Space>
      )
    },
    {
      title: 'Notes',
      dataIndex: 'notes',
      key: 'notes',
      ellipsis: true,
      render: (text) => text ? (
        <Tooltip title={text}>
          <Text type="secondary" ellipsis>{text}</Text>
        </Tooltip>
      ) : (
        <Text type="secondary" style={{ fontStyle: 'italic' }}>No notes</Text>
      )
    },
    {
      title: 'Created',
      dataIndex: 'createdDate',
      key: 'createdDate',
      width: 130,
      render: (date) => (
        <Text type="secondary" style={{ fontSize: 12 }}>
          {dayjs(date).format('MMM D, YYYY')}
        </Text>
      )
    },
    {
      title: 'Status',
      dataIndex: 'isActive',
      key: 'isActive',
      width: 90,
      align: 'center',
      render: (isActive) => (
        <Tag color={isActive ? 'success' : 'default'}>
          {isActive ? 'Active' : 'Inactive'}
        </Tag>
      )
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 120,
      align: 'center',
      render: (_, record) => (
        <Space>
          <Tooltip title="Edit">
            <Button
              type="text"
              size="small"
              icon={<EditOutlined />}
              onClick={() => openEditModal(record)}
            />
          </Tooltip>
          <Tooltip title="Delete">
            <Popconfirm
              title="Delete this topic?"
              description={
                <div style={{ maxWidth: 250 }}>
                  <p>This will delete the topic.</p>
                  <p style={{ color: '#ff4d4f', fontSize: 12 }}>
                    Note: If this topic is used in notes or has child topics, deletion will fail.
                  </p>
                </div>
              }
              onConfirm={() => handleDelete(record.topicID)}
              okText="Delete"
              okButtonProps={{ danger: true }}
              cancelText="Cancel"
            >
              <Button
                type="text"
                size="small"
                danger
                icon={<DeleteOutlined />}
              />
            </Popconfirm>
          </Tooltip>
        </Space>
      )
    }
  ]

  const getChildCount = (topicId: number): number => {
    return topics.filter(t => 
      t.parentTopicIDs && t.parentTopicIDs.includes(topicId)
    ).length
  }

  return (
    <>
      <Card
        title={
          <Space>
            <FolderOutlined />
            <span>Topics Management</span>
          </Space>
        }
        extra={
          <Space>
            <Button icon={<ReloadOutlined />} onClick={loadTopics} loading={loading}>
              Refresh
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreateModal}>
              New Topic
            </Button>
          </Space>
        }
      >
        {/* Search Bar */}
        <div style={{ marginBottom: 16 }}>
          <Search
            placeholder="Search topics by name, notes, or parent topics..."
            allowClear
            enterButton={<SearchOutlined />}
            size="large"
            value={searchText}
            onChange={(e) => handleSearch(e.target.value)}
            onSearch={handleSearch}
            style={{ maxWidth: 600 }}
            suffix={
              searchText ? (
                <CloseCircleOutlined
                  style={{ color: '#999', cursor: 'pointer' }}
                  onClick={handleClearSearch}
                />
              ) : null
            }
          />
          {searchText && (
            <div style={{ marginTop: 8 }}>
              <Text type="secondary">
                Found {filteredTopics.length} topic{filteredTopics.length !== 1 ? 's' : ''} matching "{searchText}"
              </Text>
            </div>
          )}
        </div>

        {/* Stats */}
        <div style={{ marginBottom: 16, padding: 12, background: '#f5f5f5', borderRadius: 8 }}>
          <Space size="large">
            <div>
              <Text type="secondary">
                {searchText ? 'Showing:' : 'Total Topics:'}
              </Text>{' '}
              <Text strong style={{ fontSize: 16 }}>
                {filteredTopics.length}
                {searchText && topics.length !== filteredTopics.length && (
                  <Text type="secondary" style={{ fontSize: 12, marginLeft: 4 }}>
                    of {topics.length}
                  </Text>
                )}
              </Text>
            </div>
            <div>
              <Text type="secondary">Root Topics:</Text>{' '}
              <Text strong style={{ fontSize: 16 }}>
                {filteredTopics.filter(t => !t.parentTopicIDs || t.parentTopicIDs.length === 0).length}
              </Text>
            </div>
            <div>
              <Text type="secondary">Child Topics:</Text>{' '}
              <Text strong style={{ fontSize: 16 }}>
                {filteredTopics.filter(t => t.parentTopicIDs && t.parentTopicIDs.length > 0).length}
              </Text>
            </div>
          </Space>
        </div>

        <Table
          dataSource={filteredTopics}
          columns={columns}
          rowKey="topicID"
          loading={loading}
          pagination={{
            pageSize: 20,
            showSizeChanger: true,
            showTotal: (total) => `${total} topic${total !== 1 ? 's' : ''}`
          }}
          locale={{
            emptyText: searchText ? (
              <Empty
                description={`No topics found matching "${searchText}"`}
                image={Empty.PRESENTED_IMAGE_SIMPLE}
              >
                <Button onClick={handleClearSearch}>Clear Search</Button>
              </Empty>
            ) : (
              <Empty
                description="No topics yet. Create your first topic to organize your notes!"
                image={Empty.PRESENTED_IMAGE_SIMPLE}
              />
            )
          }}
        />
      </Card>

      {/* Create/Edit Modal */}
      <Modal
        title={
          <Space>
            <FolderOutlined />
            {editingTopic ? 'Edit Topic' : 'Create New Topic'}
          </Space>
        }
        open={modalVisible}
        onCancel={() => {
          setModalVisible(false)
          form.resetFields()
        }}
        footer={null}
        width={600}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          style={{ marginTop: 24 }}
        >
          <Form.Item
            name="description"
            label="Topic Name"
            rules={[
              { required: true, message: 'Please enter a topic name' },
              { max: 100, message: 'Topic name must be 100 characters or less' }
            ]}
          >
            <Input
              placeholder="e.g., Project Planning, Team Meetings, Bug Reports"
              maxLength={100}
              showCount
            />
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
                (option?.label as string ?? '').toLowerCase().includes(input.toLowerCase())
              }
              options={getAvailableParents().map(t => ({
                value: t.topicID,
                label: t.description
              }))}
              maxTagCount="responsive"
            />
          </Form.Item>

          <Form.Item
            name="notes"
            label="Notes (Optional)"
            tooltip="Add any additional context or guidelines for this topic"
          >
            <TextArea
              placeholder="Add description or guidelines for this topic..."
              rows={4}
              maxLength={500}
              showCount
            />
          </Form.Item>

          <Form.Item style={{ marginBottom: 0, marginTop: 24 }}>
            <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
              <Button onClick={() => {
                setModalVisible(false)
                form.resetFields()
              }}>
                Cancel
              </Button>
              <Button type="primary" htmlType="submit" loading={saving}>
                {editingTopic ? 'Update Topic' : 'Create Topic'}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </>
  )
}
