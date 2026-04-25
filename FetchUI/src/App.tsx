import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { ConfigProvider, theme } from 'antd'
import AppLayout from './components/layout/AppLayout'
import Login from './pages/auth/Login'
import Register from './pages/auth/Register'
import NotesList from './pages/notes/NotesList'
import NoteCreate from './pages/notes/NoteCreate'
import NoteDetail from './pages/notes/NoteDetail'
import NoteEdit from './pages/notes/NoteEdit'
import TopicsList from './pages/topics/TopicsList'
import LabelsList from './pages/labels/LabelsList'
import Search from './pages/search/Search'
import { useAuthStore } from './store/auth'

// ✅ Protected route wrapper
const Protected = ({ children }: { children: React.ReactNode }) => {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const token = useAuthStore((s: any) => s.token)

  return isAuthenticated && !!token ? <>{children}</> : <Navigate to="/login" replace />
}

// Fetch brand token - customize these colors to your taste
const fetchTheme = {
  token: {
    colorPrimary: '#4f46e5',
    colorSuccess: '#10b981',
    colorWarning: '#f59e0b',
    colorError: '#ef4444',
    borderRadius: 8,
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif"
  },
  algorithm: theme.defaultAlgorithm
}

export default function App() {
  return (
    <ConfigProvider theme={fetchTheme}>
      <BrowserRouter>
        <Routes>
          {/* Public routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* Protected routes - all inside AppLayout */}
          <Route
            path="/"
            element={
              <Protected>
                <AppLayout />
              </Protected>
            }
          >
            <Route index element={<Navigate to="/notes" replace />} />
            <Route path="notes" element={<NotesList />} />
            <Route path="notes/create" element={<NoteCreate />} />
            <Route path="notes/:id" element={<NoteDetail />} />
            <Route path="notes/edit/:id" element={<NoteEdit />} />
            <Route path="topics" element={<TopicsList />} />
            <Route path="labels" element={<LabelsList />} />
            <Route path="search" element={<Search />} />
          </Route>

          {/* Catch all */}
          <Route path="*" element={<Navigate to="/notes" replace />} />
        </Routes>
      </BrowserRouter>
    </ConfigProvider>
  )
}