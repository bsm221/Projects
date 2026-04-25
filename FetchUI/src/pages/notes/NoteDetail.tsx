import { useEffect, useMemo, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Card, Button, Space, Typography, Tag, Divider, message, Spin, Popconfirm } from 'antd'
import { ArrowLeftOutlined, EditOutlined, DeleteOutlined, DownloadOutlined, ShareAltOutlined, LockOutlined } from '@ant-design/icons'
import { notesApi } from '../../api/notes'
import { attachmentsApi, downloadBlob } from '../../api/attachment'
import type { NoteDetailsDto, AttachmentDto } from '../../types'
import { formatFileSize } from '../../types'
import { useAuthStore } from '../../store/auth'
import { useUiStore } from '../../store/ui'
import dayjs from 'dayjs'

const { Title, Text } = Typography

export default function NoteDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const user = useAuthStore((s) => s.user)
  const adminViewAllNotes = useUiStore((s) => s.adminViewAllNotes)

  const adminViewAllMode = useMemo(
    () => !!user?.isAdmin && adminViewAllNotes,
    [user?.isAdmin, adminViewAllNotes]
  )

  const [note, setNote] = useState<NoteDetailsDto | null>(null)
  const [attachments, setAttachments] = useState<AttachmentDto[]>([])
  const [loading, setLoading] = useState(true)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    const load = async () => {
      if (!id) return
      setLoading(true)
      try {
        const noteId = parseInt(id, 10)
        const [noteData, attachData] = await Promise.all([
          notesApi.getDetails(noteId, { adminViewAllMode }),
          attachmentsApi.getByNote(noteId)
        ])
        setNote(noteData)
        setAttachments(Array.isArray(attachData) ? attachData : [])
      } catch (e) {
        message.error('Failed to load note')
        setNote(null)
        setAttachments([])
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [id, adminViewAllMode])

  const handleDelete = async () => {
    if (!id || !note) return
    if (!note.canDelete) {
      message.warning('You do not have permission to delete this note.')
      return
    }

    setDeleting(true)
    try {
      await notesApi.delete(parseInt(id, 10))
      message.success('Note deleted')
      navigate('/notes')
    } catch {
      message.error('Failed to delete note')
    } finally {
      setDeleting(false)
    }
  }

  const handleDownload = async (att: AttachmentDto) => {
    try {
      const blob = await attachmentsApi.download(att.attachmentID)
      downloadBlob(blob, att.fileName)
      message.success('Downloaded')
    } catch {
      message.error('Download failed')
    }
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
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/notes')}>
            Back to Notes
          </Button>
        </div>
      </Card>
    )
  }

  const createdBy = note.createdByFullName ?? note.createdByUsername ?? 'Unknown'
  const modifiedBy = note.modifiedByFullName ?? note.modifiedByUsername ?? 'Unknown'

  return (
    <>
      <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/notes')} style={{ marginBottom: 16 }}>
        Back to Notes
      </Button>

      <Card
        title={<Title level={3} style={{ margin: 0 }}>Note Details</Title>}
        extra={
          <Space>
            <Tag
              icon={note.isShared ? <ShareAltOutlined /> : <LockOutlined />}
              color={note.isShared ? 'blue' : 'default'}
            >
              {note.isShared ? 'Shared' : 'Private'}
            </Tag>

            {!note.canEdit && <Tag color="orange">Read-only</Tag>}

            <Button
              icon={<EditOutlined />}
              disabled={!note.canEdit}
              onClick={() => navigate(`/notes/edit/${note.notesID}`)}
            >
              Edit
            </Button>

            <Popconfirm
              title="Delete this note?"
              description="This action cannot be undone."
              okText="Delete"
              okButtonProps={{ danger: true, loading: deleting }}
              onConfirm={handleDelete}
              disabled={!note.canDelete}
            >
              <Button danger icon={<DeleteOutlined />} disabled={!note.canDelete} loading={deleting}>
                Delete
              </Button>
            </Popconfirm>
          </Space>
        }
      >
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          {/* Topics */}
          {note.topics?.length > 0 && (
            <div>
              <Text type="secondary">Topics:</Text>
              <div style={{ marginTop: 8 }}>
                {note.topics.map(t => (
                  <Tag key={t.topicID} color="blue">{t.description}</Tag>
                ))}
              </div>
            </div>
          )}

          {/* Labels */}
          {note.labels?.length > 0 && (
            <div>
              <Text type="secondary">Labels:</Text>
              <div style={{ marginTop: 8 }}>
                {note.labels.map(l => (
                  <Tag key={l.labelID} color={l.colorCode ?? undefined}>{l.labelName}</Tag>
                ))}
              </div>
            </div>
          )}

          <Divider />

          {/* Attribution */}
          <div>
            <Text type="secondary">
              Created: {createdBy} • {dayjs(note.createdDate).format('MMM D, YYYY h:mm A')}
            </Text>
            <br />
            <Text type="secondary">
              Modified: {modifiedBy} • {dayjs(note.modifiedDate).format('MMM D, YYYY h:mm A')}
            </Text>
          </div>

          <Divider />

          {/* Note body */}
          <div dangerouslySetInnerHTML={{ __html: note.notes }} />

          {/* Attachments */}
          {attachments.length > 0 && (
            <>
              <Divider />
              <Title level={5}>Attachments ({attachments.length})</Title>
              <Space direction="vertical" style={{ width: '100%' }}>
                {attachments.map(att => (
                  <Card key={att.attachmentID} size="small" style={{ background: '#fafafa' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <Text strong>{att.fileName}</Text>
                        <br />
                        <Text type="secondary" style={{ fontSize: 12 }}>
                          {formatFileSize(att.fileSize)} • {dayjs(att.createdDate).format('MMM D, YYYY')}
                        </Text>
                      </div>

                      <Button icon={<DownloadOutlined />} onClick={() => handleDownload(att)}>
                        Download
                      </Button>
                    </div>
                  </Card>
                ))}
              </Space>
            </>
          )}
        </Space>
      </Card>
    </>
  )
}

