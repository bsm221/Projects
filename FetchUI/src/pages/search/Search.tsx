import { Card, Input, Typography } from 'antd'
import { SearchOutlined } from '@ant-design/icons'

const { Title } = Typography

export default function Search() {
  return (
    <Card>
      <Title level={3}>Search Notes</Title>
      <Input.Search
        placeholder="Search for notes..."
        size="large"
        prefix={<SearchOutlined />}
        enterButton="Search"
      />
      <div style={{ marginTop: 24, textAlign: 'center', color: '#999' }}>
        Enter search terms above
      </div>
    </Card>
  )
}
