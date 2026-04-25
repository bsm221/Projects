import { useEffect, useMemo, useRef, useState } from 'react'
import { Outlet, useNavigate, useLocation } from 'react-router-dom'
import {
  Layout,
  Menu,
  Avatar,
  Dropdown,
  Typography,
  Badge,
  Space,
  Button,
  theme,
  Modal,
  message,
  Switch,
  Tooltip,
  Alert
} from 'antd'
import {
  FileTextOutlined,
  TagsOutlined,
  FolderOutlined,
  UserOutlined,
  LogoutOutlined,
  SettingOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  PlusOutlined,
  BellOutlined
} from '@ant-design/icons'
import { useAuthStore, decodeJwtExpMs } from '../../store/auth'
import { authApi } from '../../api/auth'
import { useUiStore } from '../../store/ui'
import { useApiStatusStore } from '../../store/apiStatus'

const { Header, Sider, Content } = Layout
const { Text } = Typography

function formatMMSS(totalSeconds: number) {
  const s = Math.max(0, totalSeconds)
  const mm = String(Math.floor(s / 60)).padStart(2, '0')
  const ss = String(s % 60).padStart(2, '0')
  return `${mm}:${ss}`
}

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()

  const resetUi = useUiStore((s) => s.resetUi)

  const { isOnline, lastError, setOnline } = useApiStatusStore((s) => ({
    isOnline: s.isOnline,
    lastError: s.lastError,
    setOnline: s.setOnline
  }))

  const { user, logout, getDisplayName, token: authToken, expiresAt, setToken } =
    useAuthStore((s) => ({
      user: s.user,
      logout: s.logout,
      getDisplayName: s.getDisplayName,
      token: s.token,
      expiresAt: s.expiresAt,
      setToken: s.setToken
    }))

  // Rename antd token to avoid clashing with auth token
  const { token: antdToken } = theme.useToken()

  // ----- Session renewal state -----
  const [sessionModalOpen, setSessionModalOpen] = useState(false)
  const [secondsToExpiry, setSecondsToExpiry] = useState<number>(0)
  const [secondsToAutoLogout, setSecondsToAutoLogout] = useState<number>(60)
  const [refreshing, setRefreshing] = useState(false)

  const promptShownRef = useRef(false)
  const tickIntervalRef = useRef<number | null>(null)
  const autoLogoutTimeoutRef = useRef<number | null>(null)
  const autoLogoutIntervalRef = useRef<number | null>(null)

  const adminViewAllNotes = useUiStore((s) => s.adminViewAllNotes)
  const setAdminViewAllNotes = useUiStore((s) => s.setAdminViewAllNotes)

  const isNotesRoute = location.pathname.startsWith('/notes')

  // ✅ Centralized timer cleanup (preserves your prior behavior)
  const clearSessionTimers = () => {
    setSessionModalOpen(false)
    promptShownRef.current = false

    if (tickIntervalRef.current) window.clearInterval(tickIntervalRef.current)
    if (autoLogoutTimeoutRef.current) window.clearTimeout(autoLogoutTimeoutRef.current)
    if (autoLogoutIntervalRef.current) window.clearInterval(autoLogoutIntervalRef.current)

    tickIntervalRef.current = null
    autoLogoutTimeoutRef.current = null
    autoLogoutIntervalRef.current = null

    setSecondsToAutoLogout(60)
  }

  // ✅ Manual logout (menu click / user chooses logout)
  const handleUserLogout = () => {
    clearSessionTimers()
    resetUi()
    logout('User Logout')
    navigate('/login')
  }

  // ✅ Auto logout (inactivity timeout / token expiry / refresh failure)
  const handleAutoLogout = () => {
    clearSessionTimers()
    resetUi()
    logout('Auto Logout')
    navigate('/login')
  }

  const startAutoLogoutGrace = () => {
    // 60-second no-response window
    const graceDeadline = Date.now() + 60_000
    setSecondsToAutoLogout(60)

    if (autoLogoutTimeoutRef.current) window.clearTimeout(autoLogoutTimeoutRef.current)
    if (autoLogoutIntervalRef.current) window.clearInterval(autoLogoutIntervalRef.current)

    autoLogoutTimeoutRef.current = window.setTimeout(() => {
      message.warning('Session ended due to inactivity.')
      handleAutoLogout()
    }, 60_000)

    autoLogoutIntervalRef.current = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((graceDeadline - Date.now()) / 1000))
      setSecondsToAutoLogout(remaining)
    }, 250)
  }

  const openSessionModal = () => {
    if (sessionModalOpen) return
    setSessionModalOpen(true)
    startAutoLogoutGrace()
  }

  const closeSessionModal = () => {
    setSessionModalOpen(false)

    if (autoLogoutTimeoutRef.current) window.clearTimeout(autoLogoutTimeoutRef.current)
    if (autoLogoutIntervalRef.current) window.clearInterval(autoLogoutIntervalRef.current)

    autoLogoutTimeoutRef.current = null
    autoLogoutIntervalRef.current = null
    setSecondsToAutoLogout(60)
  }

  const handleContinueSession = async () => {
    setRefreshing(true)
    try {
      const newToken = await authApi.refresh() // returns token string from { token }
      const newExpiresAtMs = decodeJwtExpMs(newToken)
      if (!newExpiresAtMs) {
        throw new Error('Unable to decode exp from refreshed token')
      }
      setToken({ token: newToken, expiresAt: newExpiresAtMs })
      closeSessionModal()
      promptShownRef.current = false
      message.success('Session extended.')
    } catch (e) {
      message.error('Unable to refresh session. Please sign in again.')
      handleAutoLogout()
    } finally {
      setRefreshing(false)
    }
  }

  // ----- Global session timer -----
  useEffect(() => {
    // If no token or expiry, ensure modal closed & timers cleared
    if (!authToken || !expiresAt) {
      closeSessionModal()
      promptShownRef.current = false
      if (tickIntervalRef.current) window.clearInterval(tickIntervalRef.current)
      tickIntervalRef.current = null
      setSecondsToExpiry(0)
      return
    }

    const tick = () => {
      const remainingSec = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000))
      setSecondsToExpiry(remainingSec)

      // Expired -> logout (auto)
      if (remainingSec <= 0) {
        message.warning('Session expired. Please sign in again.')
        handleAutoLogout()
        return
      }

      // Show modal at <= 2 minutes remaining, once per session window
      if (remainingSec <= 120 && !promptShownRef.current) {
        promptShownRef.current = true
        openSessionModal()
      }
    }

    // Initial tick + interval
    tick()
    if (tickIntervalRef.current) window.clearInterval(tickIntervalRef.current)
    tickIntervalRef.current = window.setInterval(tick, 1000)

    return () => {
      if (tickIntervalRef.current) window.clearInterval(tickIntervalRef.current)
      tickIntervalRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authToken, expiresAt])

  // Derive active menu key from URL
  const selectedKey = '/' + (location.pathname.split('/')[1] || 'notes')

  const menuItems = useMemo(
    () => [
      {
        key: '/notes',
        icon: <FileTextOutlined />,
        label: 'My Notes',
        onClick: () => navigate('/notes')
      },
      {
        key: '/topics',
        icon: <FolderOutlined />,
        label: 'Topics',
        onClick: () => navigate('/topics')
      },
      {
        key: '/labels',
        icon: <TagsOutlined />,
        label: 'Labels',
        onClick: () => navigate('/labels')
      }
    ],
    [navigate]
  )

  const userMenuItems = [
    {
      key: 'profile',
      icon: <UserOutlined />,
      label: 'Profile',
      onClick: () => navigate('/profile')
    },
    ...(user?.isAdmin
      ? [
          {
            key: 'admin',
            icon: <SettingOutlined />,
            label: 'Administration',
            onClick: () => navigate('/admin')
          }
        ]
      : []),
    { type: 'divider' as const },
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: 'Logout',
      danger: true,
      onClick: handleUserLogout
    }
  ]

  return (
    <Layout style={{ minHeight: '100vh' }}>
      {!isOnline && (
        <div style={{ padding: '8px 16px' }}>
          <Alert
            type="warning"
            showIcon
            message="API unreachable"
            description={
              <div>
                <div style={{ marginBottom: 8 }}>{lastError ?? 'Network error'}</div>
                <Button
                  size="small"
                  onClick={() => {
                    // A lightweight “retry” just flips to online; next request will confirm.
                    setOnline()
                    message.info('Retrying...')
                  }}
                >
                  Retry
                </Button>
              </div>
            }
          />
        </div>
      )}

      {/* ✅ Session renewal modal */}
      <Modal
        open={sessionModalOpen}
        title="Continue Session?"
        closable={false}
        maskClosable={false}
        okText="Continue"
        cancelText="Logout"
        okButtonProps={{ loading: refreshing }}
        cancelButtonProps={{ danger: true }}
        onOk={handleContinueSession}
        onCancel={handleUserLogout}
      >
        <div style={{ lineHeight: 1.6 }}>
          <Text>
            Your session will expire in <Text strong>{formatMMSS(secondsToExpiry)}</Text>.
          </Text>
          <br />
          <Text type="secondary">
            If you don’t respond within <Text strong>{secondsToAutoLogout}s</Text>, you will be signed out automatically.
          </Text>
        </div>
      </Modal>

      {/* ── Sidebar ── */}
      <Sider
        collapsible
        collapsed={collapsed}
        onCollapse={setCollapsed}
        trigger={null}
        width={220}
        style={{
          background: antdToken.colorBgContainer,
          borderRight: `1px solid ${antdToken.colorBorderSecondary}`,
          position: 'fixed',
          height: '100vh',
          left: 0,
          top: 0,
          bottom: 10,
          zIndex: 100
        }}
      >
        {/* Logo */}
        <div
          style={{
            height: 101,
            display: 'flex',
            alignItems: 'center',
            justifyContent: collapsed ? 'center' : 'flex-start',
            padding: collapsed ? 0 : '0 20px',
            borderBottom: `5px solid ${antdToken.colorBorderSecondary}`,
            cursor: 'pointer'
          }}
          onClick={() => navigate('/notes')}
        >
          <span style={{ fontSize: 22 }}>
            <img style={{ height: 80 }} src="/fetch.jpg" />
          </span>
          {!collapsed && (
            <Text
              strong
              style={{
                marginLeft: 10,
                fontSize: 18,
                color: antdToken.colorPrimary,
                letterSpacing: '-0.5px'
              }}
            >
              Fetch
            </Text>
          )}
        </div>

        {/* Navigation */}
        <Menu
          mode="inline"
          selectedKeys={[selectedKey]}
          items={menuItems}
          style={{ border: 'none', marginTop: 8 }}
        />

        {/* Quick Create at bottom of sidebar */}
        {!collapsed && (
          <div style={{ position: 'absolute', bottom: 70, width: '100%', padding: '0 12px' }}>
            <Button type="primary" icon={<PlusOutlined />} block onClick={() => navigate('/notes/create')}>
              New Note
            </Button>
          </div>
        )}
      </Sider>

      {/* ── Main area ── */}
      <Layout style={{ marginLeft: collapsed ? 80 : 220, transition: 'margin 0.2s' }}>
        {/* ── Header ── */}
        <Header
          style={{
            position: 'sticky',
            top: 0,
            zIndex: 99,
            background: antdToken.colorBgContainer,
            borderBottom: `1px solid ${antdToken.colorBorderSecondary}`,
            padding: '0 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            height: 64
          }}
        >
          {/* Collapse toggle */}
          <Button
            type="text"
            icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            onClick={() => setCollapsed(!collapsed)}
            style={{ fontSize: 16, width: 40, height: 40 }}
          />

          {/* Right side: user */}
          <Space size="middle">
            <Badge count={0} showZero={false}>
              <Button type="text" icon={<BellOutlined />} shape="circle" />
              {user?.isAdmin && isNotesRoute && (
                <Tooltip title="When ON, you can view all notes, but notes you don't own are read-only.">
                  <Space>
                    <Text style={{ fontSize: 12 }}>View All Notes</Text>
                    <Switch checked={adminViewAllNotes} onChange={setAdminViewAllNotes} />
                  </Space>
                </Tooltip>
              )}
            </Badge>

            <Dropdown menu={{ items: userMenuItems }} placement="bottomRight" arrow>
              <Space style={{ cursor: 'pointer' }}>
                <Avatar style={{ backgroundColor: antdToken.colorPrimary }} icon={<UserOutlined />} />
                <div style={{ lineHeight: 1.3 }}>
                  <Text strong style={{ display: 'block', fontSize: 13 }}>
                    {getDisplayName()}
                  </Text>
                </div>
              </Space>
            </Dropdown>
          </Space>
        </Header>

        {/* ── Page content ── */}
        <Content
          style={{
            padding: 24,
            background: '#f5f5f5',
            minHeight: 'calc(100vh - 64px)'
          }}
        >
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  )
}