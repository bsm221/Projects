// =============================================
// src/pages/labels/LabelsList.tsx
// UPDATED: Added search functionality
// =============================================
import { useEffect, useState } from 'react'
import {
  Card, Table, Button, Space, message, Modal, Form, Input,
  Popconfirm, Typography, Tag, Tooltip, Empty, ColorPicker
} from 'antd'
import type { Color } from 'antd/es/color-picker'
import {
  PlusOutlined, EditOutlined, DeleteOutlined, TagsOutlined,
  ReloadOutlined, BgColorsOutlined, SearchOutlined, CloseCircleOutlined
} from '@ant-design/icons'
import { labelsApi } from '../../api/labels'
import type { LabelDto, CreateLabelDto, UpdateLabelDto } from '../../types'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'

const { Title, Text, Paragraph } = Typography
const { TextArea } = Input
const { Search } = Input

const PRESET_COLORS = [
  '#f5222d', '#fa541c', '#fa8c16', '#faad14', '#fadb14',
  '#a0d911', '#52c41a', '#13c2c2', '#1890ff', '#2f54eb',
  '#722ed1', '#eb2f96', '#666666', '#999999', '#cccccc'
]

export default function LabelsList() {
  const [labels, setLabels] = useState<LabelDto[]>([])
  const [filteredLabels, setFilteredLabels] = useState<LabelDto[]>([])
  const [loading, setLoading] = useState(true)
  const [modalVisible, setModalVisible] = useState(false)
  const [editingLabel, setEditingLabel] = useState<LabelDto | null>(null)
  const [saving, setSaving] = useState(false)
  const [selectedColor, setSelectedColor] = useState<string>('#1890ff')
  const [searchText, setSearchText] = useState('')
  const [form] = Form.useForm()

  useEffect(() => {
    loadLabels()
  }, [])

  useEffect(() => {
    // Filter labels when search text changes
    if (!searchText.trim()) {
      setFilteredLabels(labels)
    } else {
      const searchLower = searchText.toLowerCase()
      const filtered = labels.filter(label => {
        // Search in label name
        const matchesName = label.labelName?.toLowerCase().includes(searchLower)
        
        // Search in description
        const matchesDescription = label.description?.toLowerCase().includes(searchLower)
        
        // Search in color code
        const matchesColor = label.colorCode?.toLowerCase().includes(searchLower)
        
        return matchesName || matchesDescription || matchesColor
      })
      setFilteredLabels(filtered)
    }
  }, [searchText, labels])

  const loadLabels = async () => {
    setLoading(true)
    try {
      const data = await labelsApi.getAll()
      setLabels(data)
      setFilteredLabels(data)
      console.log(`✅ Loaded ${data.length} labels`)
    } catch (error) {
      message.error('Failed to load labels')
      console.error('Error loading labels:', error)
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
    setEditingLabel(null)
    setSelectedColor('#1890ff')
    form.resetFields()
    setModalVisible(true)
  }

  const openEditModal = (label: LabelDto) => {
    setEditingLabel(label)
    setSelectedColor(label.colorCode || '#1890ff')
    form.setFieldsValue({
      labelName: label.labelName,
      description: label.description
    })
    setModalVisible(true)
  }

  const handleSubmit = async (values: any) => {
    setSaving(true)
    try {
      if (editingLabel) {
        const updateDto: UpdateLabelDto = {
          labelName: values.labelName,
          description: values.description,
          colorCode: selectedColor
        }
        await labelsApi.update(editingLabel.labelID, updateDto)
        message.success('Label updated successfully!')
      } else {
        const createDto: CreateLabelDto = {
          labelName: values.labelName,
          description: values.description,
          colorCode: selectedColor
        }
        await labelsApi.create(createDto)
        message.success('Label created successfully!')
      }
      setModalVisible(false)
      form.resetFields()
      loadLabels()
    } catch (error) {
      message.error(editingLabel ? 'Failed to update label' : 'Failed to create label')
      console.error('Error saving label:', error)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (labelId: number) => {
    try {
      await labelsApi.delete(labelId)
      message.success('Label deleted')
      setLabels(prev => prev.filter(l => l.labelID !== labelId))
    } catch (error: any) {
      if (error.response?.status === 409 || error.response?.data?.includes('REFERENCE')) {
        message.error('Cannot delete label - it is being used by notes')
      } else {
        message.error('Failed to delete label')
      }
      console.error('Error deleting label:', error)
    }
  }

  const handleColorChange = (color: Color) => {
    setSelectedColor(color.toHexString())
  }

  const columns: ColumnsType<LabelDto> = [
    {
      title: 'Label',
      dataIndex: 'labelName',
      key: 'labelName',
      width: 250,
      render: (text, record) => (
        <Tag
          color={record.colorCode || 'default'}
          style={{
            fontSize: 14,
            padding: '4px 12px',
            borderRadius: 6,
            fontWeight: 500
          }}
        >
          {text}
        </Tag>
      )
    },
    {
      title: 'Color',
      dataIndex: 'colorCode',
      key: 'colorCode',
      width: 120,
      align: 'center',
      render: (color) => (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: 6,
              background: color || '#d9d9d9',
              border: '2px solid #fff',
              boxShadow: '0 2px 8px rgba(0,0,0,0.15)'
            }}
          />
          <Text
            type="secondary"
            style={{ marginLeft: 8, fontSize: 11, fontFamily: 'monospace' }}
          >
            {color || 'None'}
          </Text>
        </div>
      )
    },
    {
      title: 'Description',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
      render: (text) => text ? (
        <Tooltip title={text}>
          <Text type="secondary" ellipsis>{text}</Text>
        </Tooltip>
      ) : (
        <Text type="secondary" style={{ fontStyle: 'italic' }}>No description</Text>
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
              title="Delete this label?"
              description={
                <div style={{ maxWidth: 250 }}>
                  <p>This will delete the label.</p>
                  <p style={{ color: '#ff4d4f', fontSize: 12 }}>
                    Note: If this label is used in notes, deletion will fail.
                  </p>
                </div>
              }
              onConfirm={() => handleDelete(record.labelID)}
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

  return (
    <>
      <Card
        title={
          <Space>
            <TagsOutlined />
            <span>Labels Management</span>
          </Space>
        }
        extra={
          <Space>
            <Button icon={<ReloadOutlined />} onClick={loadLabels} loading={loading}>
              Refresh
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreateModal}>
              New Label
            </Button>
          </Space>
        }
      >
        {/* Search Bar */}
        <div style={{ marginBottom: 16 }}>
          <Search
            placeholder="Search labels by name, description, or color..."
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
                Found {filteredLabels.length} label{filteredLabels.length !== 1 ? 's' : ''} matching "{searchText}"
              </Text>
            </div>
          )}
        </div>

        {/* Stats & Color Guide */}
        <div style={{ marginBottom: 16 }}>
          <div style={{ padding: 12, background: '#f5f5f5', borderRadius: 8, marginBottom: 12 }}>
            <Space size="large">
              <div>
                <Text type="secondary">
                  {searchText ? 'Showing:' : 'Total Labels:'}
                </Text>{' '}
                <Text strong style={{ fontSize: 16 }}>
                  {filteredLabels.length}
                  {searchText && labels.length !== filteredLabels.length && (
                    <Text type="secondary" style={{ fontSize: 12, marginLeft: 4 }}>
                      of {labels.length}
                    </Text>
                  )}
                </Text>
              </div>
              <div>
                <Text type="secondary">Active Labels:</Text>{' '}
                <Text strong style={{ fontSize: 16 }}>
                  {filteredLabels.filter(l => l.isActive).length}
                </Text>
              </div>
            </Space>
          </div>

          {/* Quick color preview */}
          {filteredLabels.length > 0 && (
            <div style={{ padding: 12, background: '#fafafa', borderRadius: 8 }}>
              <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 8 }}>
                {searchText ? 'Matching Labels:' : 'All Labels:'}
              </Text>
              <Space wrap>
                {filteredLabels.map(label => (
                  <Tag
                    key={label.labelID}
                    color={label.colorCode || 'default'}
                    style={{ margin: 0 }}
                  >
                    {label.labelName}
                  </Tag>
                ))}
              </Space>
            </div>
          )}
        </div>

        <Table
          dataSource={filteredLabels}
          columns={columns}
          rowKey="labelID"
          loading={loading}
          pagination={{
            pageSize: 20,
            showSizeChanger: true,
            showTotal: (total) => `${total} label${total !== 1 ? 's' : ''}`
          }}
          locale={{
            emptyText: searchText ? (
              <Empty
                description={`No labels found matching "${searchText}"`}
                image={Empty.PRESENTED_IMAGE_SIMPLE}
              >
                <Button onClick={handleClearSearch}>Clear Search</Button>
              </Empty>
            ) : (
              <Empty
                description="No labels yet. Create your first label to categorize your notes!"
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
            <TagsOutlined />
            {editingLabel ? 'Edit Label' : 'Create New Label'}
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
            name="labelName"
            label="Label Name"
            rules={[
              { required: true, message: 'Please enter a label name' },
              { max: 50, message: 'Label name must be 50 characters or less' }
            ]}
          >
            <Input
              placeholder="e.g., Urgent, In Progress, Completed, Bug"
              maxLength={50}
              showCount
            />
          </Form.Item>

          <Form.Item
            label={
              <Space>
                <BgColorsOutlined />
                <span>Label Color</span>
              </Space>
            }
            tooltip="Choose a color to make this label stand out"
          >
            <Space direction="vertical" style={{ width: '100%' }}>
              <ColorPicker
                value={selectedColor}
                onChange={handleColorChange}
                presets={[
                  {
                    label: 'Recommended',
                    colors: PRESET_COLORS
                  }
                ]}
                showText
                size="large"
              />
              
              {/* Preview */}
              <div style={{ marginTop: 8 }}>
                <Text type="secondary" style={{ fontSize: 12 }}>Preview:</Text>
                <div style={{ marginTop: 8 }}>
                  <Tag
                    color={selectedColor}
                    style={{
                      fontSize: 14,
                      padding: '6px 16px',
                      borderRadius: 6,
                      fontWeight: 500
                    }}
                  >
                    {form.getFieldValue('labelName') || 'Label Preview'}
                  </Tag>
                </div>
              </div>
            </Space>
          </Form.Item>

          <Form.Item
            name="description"
            label="Description (Optional)"
            tooltip="Add any additional context for when to use this label"
          >
            <TextArea
              placeholder="Add description or usage guidelines for this label..."
              rows={3}
              maxLength={200}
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
                {editingLabel ? 'Update Label' : 'Create Label'}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </>
  )
}
