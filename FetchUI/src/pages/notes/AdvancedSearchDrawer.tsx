// File: src/pages/notes/AdvancedSearchDrawer.tsx
// UPDATED: Uses dateFrom/dateTo to match your SearchDTOs
// =============================================
import { useState, useEffect } from 'react';
import {
  // =============================================
  Drawer,
  Form,
  Input,
  Select,
  DatePicker,
  Button,
  Space,
  Divider,
  Typography,
  Badge
} from 'antd';
import {
  SearchOutlined,
  ClearOutlined,
  FilterOutlined,
  CalendarOutlined
} from '@ant-design/icons';
import type { TopicWithRelationsDto } from '../../api/fetchApi';
import dayjs, { Dayjs } from 'dayjs';
import { labelsApi } from '../../api/labels';
import type { LabelDto } from '../../types';

const { RangePicker } = DatePicker;
const { TextArea } = Input;
const { Title, Text } = Typography;

interface SearchCriteria {
  searchText?: string;
  topicIDs?: number[];
  labelIDs?: number[];
  dateFrom?: string;    // ✅ Changed from startDate
  dateTo?: string;      // ✅ Changed from endDate
}

interface Props {
  visible: boolean;
  onClose: () => void;
  onSearch: (criteria: SearchCriteria) => void;
  allTopics: TopicWithRelationsDto[];
  initialValues?: SearchCriteria;
}

export default function AdvancedSearchDrawer({
  visible,
  onClose,
  onSearch,
  allTopics,
  initialValues
}: Props) {
  const [form] = Form.useForm();
  const [allLabels, setAllLabels] = useState<Array<{ labelID: number; labelName: string; colorCode: string | null }>>([]);
  const [filterCount, setFilterCount] = useState(0);
  const [labels, setLabels] = useState<LabelDto[]>([])

  useEffect(() => {
    if (visible) {
      loadLabels();
      
      if (initialValues) {
        const dateRange: [Dayjs | null, Dayjs | null] = [
          initialValues.dateFrom ? dayjs(initialValues.dateFrom) : null,
          initialValues.dateTo ? dayjs(initialValues.dateTo) : null
        ];
        
        form.setFieldsValue({
          searchText: initialValues.searchText,
          topicIDs: initialValues.topicIDs,
          labelIDs: initialValues.labelIDs,
          dateRange: dateRange[0] || dateRange[1] ? dateRange : undefined
        });
      }
    }
  }, [visible, initialValues]);

  const loadLabels = async () => {
    try {
      //const response = await fetch('https://localhost:7001/api/labels');
      const data = await labelsApi.getAll();
      setLabels(data);
      //const labels = await response.json();

      setAllLabels(data);
    } catch (error) {
      console.error('Error loading labels:', error);
      setAllLabels([]);
    }
  };

  const handleSearch = () => {
    const values = form.getFieldsValue();
    
    const criteria: SearchCriteria = {
      searchText: values.searchText?.trim(),
      topicIDs: values.topicIDs,
      labelIDs: values.labelIDs,
      dateFrom: values.dateRange?.[0]?.toISOString(),    // ✅ Using dateFrom
      dateTo: values.dateRange?.[1]?.toISOString()        // ✅ Using dateTo
    };

    // Remove empty values
    Object.keys(criteria).forEach(key => {
      const value = criteria[key as keyof SearchCriteria];
      if (value === undefined || value === null || value === '' || 
          (Array.isArray(value) && value.length === 0)) {
        delete criteria[key as keyof SearchCriteria];
      }
    });

    console.log('🔍 Search criteria:', criteria);
    onSearch(criteria);
  };

  const handleClear = () => {
    form.resetFields();
    setFilterCount(0);
  };

  const handleValuesChange = () => {
    const values = form.getFieldsValue();
    let count = 0;
    
    if (values.searchText?.trim()) count++;
    if (values.topicIDs?.length > 0) count++;
    if (values.labelIDs?.length > 0) count++;
    if (values.dateRange?.[0] || values.dateRange?.[1]) count++;
    
    setFilterCount(count);
  };

  return (
    <Drawer
      title={
        <Space>
          <FilterOutlined />
          <span>Advanced Search</span>
          {filterCount > 0 && (
            <Badge count={filterCount} style={{ backgroundColor: '#52c41a' }} />
          )}
        </Space>
      }
      placement="right"
      width={480}
      onClose={onClose}
      open={visible}
      footer={
        <div style={{ textAlign: 'right' }}>
          <Space>
            <Button icon={<ClearOutlined />} onClick={handleClear}>
              Clear All
            </Button>
            <Button 
              type="primary" 
              icon={<SearchOutlined />} 
              onClick={handleSearch}
              disabled={filterCount === 0}
            >
              Search ({filterCount} {filterCount === 1 ? 'filter' : 'filters'})
            </Button>
          </Space>
        </div>
      }
    >
      <Form
        form={form}
        layout="vertical"
        onValuesChange={handleValuesChange}
      >
        {/* Search Text */}
        <Form.Item
          name="searchText"
          label={
            <Space>
              <SearchOutlined />
              <strong>Note Content</strong>
            </Space>
          }
          tooltip="Search within note text content"
        >
          <TextArea
            placeholder="Enter keywords to search in notes..."
            rows={4}
            allowClear
          />
        </Form.Item>

        <Divider />

        {/* Topics Filter */}
        <Form.Item
          name="topicIDs"
          label={
            <Space>
              <FilterOutlined />
              <strong>Topics</strong>
            </Space>
          }
          tooltip="Filter by one or more topics"
        >
          <Select
            mode="multiple"
            placeholder="Select topics..."
            allowClear
            showSearch
            filterOption={(input, option) =>
              (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
            }
            options={allTopics.map(topic => ({
              label: topic.description,
              value: topic.topicID
            }))}
            maxTagCount="responsive"
          />
        </Form.Item>

        <Divider />

        {/* Labels Filter */}
        <Form.Item
          name="labelIDs"
          label={
            <Space>
              <FilterOutlined />
              <strong>Labels</strong>
            </Space>
          }
          tooltip="Filter by one or more labels"
        >
          <Select
            mode="multiple"
            placeholder="Select labels..."
            allowClear
            showSearch
            filterOption={(input, option) =>
              (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
            }
            options={allLabels.map(label => ({
              label: label.labelName,
              value: label.labelID
            }))}
            maxTagCount="responsive"
            optionRender={(option) => {
              const label = allLabels.find(l => l.labelID === option.value);
              return (
                <Space>
                  {label?.colorCode && (
                    <div
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: '50%',
                        backgroundColor: label.colorCode,
                        border: '1px solid #d9d9d9'
                      }}
                    />
                  )}
                  <span>{option.label}</span>
                </Space>
              );
            }}
          />
        </Form.Item>

        <Divider />

        {/* Date Range */}
        <Form.Item
          name="dateRange"
          label={
            <Space>
              <CalendarOutlined />
              <strong>Date Range</strong>
            </Space>
          }
          tooltip="Filter by modification date range"
        >
          <RangePicker
            style={{ width: '100%' }}
            format="YYYY-MM-DD"
            placeholder={['Start Date', 'End Date']}
            allowClear
          />
        </Form.Item>

        <Divider />

        {/* Search Tips */}
        <div style={{ 
          padding: 12, 
          background: '#f0f5ff', 
          borderRadius: 4,
          border: '1px solid #adc6ff'
        }}>
          <Title level={5} style={{ marginTop: 0 }}>💡 Search Tips</Title>
          <ul style={{ marginBottom: 0, paddingLeft: 20 }}>
            <li><Text type="secondary"><strong>Combine filters</strong> for precise results</Text></li>
            <li><Text type="secondary"><strong>Text search</strong> looks within note content</Text></li>
            <li><Text type="secondary"><strong>Multiple topics/labels</strong> = OR logic (any match)</Text></li>
            <li><Text type="secondary"><strong>Date range</strong> uses modification date</Text></li>
            <li><Text type="secondary">Click <strong>"Clear All"</strong> to reset filters</Text></li>
          </ul>
        </div>

        {/* Example Searches */}
        <div style={{ 
          marginTop: 16,
          padding: 12, 
          background: '#f6ffed', 
          borderRadius: 4,
          border: '1px solid #b7eb8f'
        }}>
          <Title level={5} style={{ marginTop: 0 }}>📋 Example Searches</Title>
          <Text type="secondary" style={{ fontSize: 12 }}>
            <strong>Meeting notes from last month:</strong><br />
            Topic: "Meetings" + Date: Last 30 days
          </Text>
          <br /><br />
          <Text type="secondary" style={{ fontSize: 12 }}>
            <strong>Urgent client tasks:</strong><br />
            Text: "client" + Label: "Urgent"
          </Text>
          <br /><br />
          <Text type="secondary" style={{ fontSize: 12 }}>
            <strong>Project planning notes:</strong><br />
            Topic: "Project Planning" + Text: "roadmap"
          </Text>
        </div>
      </Form>
    </Drawer>
  );
}
