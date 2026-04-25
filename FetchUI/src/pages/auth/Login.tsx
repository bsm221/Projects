import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Form, Input, Button, Card, message, Typography } from 'antd'
import { UserOutlined, LockOutlined } from '@ant-design/icons'
import { authApi } from '../../api/auth'
import { useAuthStore, decodeJwtExpMs } from '../../store/auth'

const { Title, Text } = Typography

type LoginValues = { username: string; password: string }

// Adjust this type to match your API if you know the exact shape.
// This is intentionally defensive.
type LoginResponse = {
  token?: string
  accessToken?: string
  expiresAt?: string | number // ISO string or epoch ms
  userID: string
  username: string
  fullName: string
  isAdmin: boolean
  // optional extras
  email?: string
  isActive?: boolean
  createdDate?: string
}

export default function Login() {
  const navigate = useNavigate()

  const setSession = useAuthStore((s) => s.setSession)
  const loginUserOnly = useAuthStore((s) => s.login) // back-compat if needed

  const [loading, setLoading] = useState(false)

  
  // ✅ show redirect reason once, then clear it
  useEffect(() => {
    const reason = sessionStorage.getItem('auth-redirect-reason')
    if (reason) {
      message.warning(reason)         // or message.info(reason)
      sessionStorage.removeItem('auth-redirect-reason')
    }
  }, [])

  const handleSubmit = async (values: LoginValues) => {
    setLoading(true)
    try {
      const response = (await authApi.login(values)) as LoginResponse

      const user = {
          userID:
            typeof response.userID === 'string'
              ? Number(response.userID)
              : response.userID,
          username: response.username,
          fullName: response.fullName,
          isAdmin: response.isAdmin,
          email: response.email ?? '',
          isActive: response.isActive ?? true,
          createdDate: response.createdDate ?? new Date().toISOString()
      }    
      const token = response.token ?? response.accessToken

      // Prefer server expiresAt if you ever add it later, else decode exp
      let expiresAtMs: number | null = null

      if (typeof response.expiresAt === 'number') {
        expiresAtMs = response.expiresAt
      } else if (typeof response.expiresAt === 'string') {
        const parsed = Date.parse(response.expiresAt)
        expiresAtMs = Number.isNaN(parsed) ? null : parsed
      } else if (token) {
        expiresAtMs = decodeJwtExpMs(token)
      }

      // ✅ fallback: if token exists but exp decode failed, assume short session (e.g. 15 min)
      if (token && !expiresAtMs) {
        expiresAtMs = Date.now() + 15 * 60 * 1000
      }


      if (token && expiresAtMs) {
        setSession({ user, token, expiresAt: expiresAtMs })
      } else {
        // If API hasn't been updated to return token yet, keep app working
        // but user will be missing auth for protected endpoints.
        loginUserOnly(user)
        message.warning('Logged in, but no token/expiry was returned. Protected API calls may fail.')
      }

      message.success('Logged in successfully!')
      navigate('/notes')

  } catch (err) {
    console.error('Login failed:', err)
    message.error(
      (err as any)?.response?.data?.error ??
      (err as any)?.response?.data?.message ??
      (err as any)?.message ??
      'Login failed'
    )

  }
  finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ display: 'flex', justifyContent: 'center', marginTop: 80 }}>
      <Card style={{ width: 360 }}>
        <Title level={3}>Fetch</Title>
        <Text type="secondary">Sign in to your account</Text>

        <Form layout="vertical" onFinish={handleSubmit} style={{ marginTop: 16 }}>
          <Form.Item
            name="username"
            rules={[{ required: true, message: 'Please enter your username' }]}
          >
            <Input prefix={<UserOutlined />} placeholder="Username" />
          </Form.Item>

          <Form.Item
            name="password"
            rules={[{ required: true, message: 'Please enter your password' }]}
          >
            <Input.Password prefix={<LockOutlined />} placeholder="Password" />
          </Form.Item>

          <Button type="primary" htmlType="submit" block loading={loading}>
            Sign In
          </Button>
        </Form>

        <div style={{ marginTop: 12 }}>
          <Text type="secondary">Don&apos;t have an account? </Text>
          <Button type="link" onClick={() => navigate('/register')} style={{ padding: 0 }}>
            Register
          </Button>
        </div>
      </Card>
    </div>
  )
}
