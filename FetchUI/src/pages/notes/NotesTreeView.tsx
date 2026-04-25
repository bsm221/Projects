// =============================================
// File: src/pages/notes/NotesTreeView.tsx
// NEW: Tree view component for hierarchical topics + notes
// Uses the new simplified database structure
// =============================================
import { useEffect, useState } from 'react';
import { Tree, Spin, message } from 'antd';
import type { TreeDataNode } from 'antd';
import { FolderOutlined, FileTextOutlined, FolderOpenOutlined } from '@ant-design/icons';
import { notesApi } from '../../api/notes';
import { TopicWithRelationsDto, NoteDetailsDto } from '../../api/fetchApi';
import { topicsApi   } from '../../api/topics';

interface NoteTreeNode extends TreeDataNode {
  key: string;
  title: React.ReactNode;
  isNote?: boolean;
  noteData?: NoteDetailsDto;
  topicId?: number;
  children?: NoteTreeNode[];
}

export default function NotesTreeView() {
  const [treeData, setTreeData] = useState<NoteTreeNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedKeys, setExpandedKeys] = useState<string[]>(['root']);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      // Fetch topics with relationships AND notes
      const [topics, notes] = await Promise.all([
        topicsApi.getAllWithRelations(),
        notesApi.getAll()
      ]);

      console.log('📊 Loaded data:', { 
        topics: topics.length, 
        notes: notes.length 
      });

      // Build tree structure
      const tree = buildHierarchicalTree(topics, notes);
      setTreeData(tree);

      console.log('✅ Tree built successfully');
    } catch (error) {
      console.error('❌ Error loading data:', error);
      message.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  // =============================================
  // BUILD HIERARCHICAL TREE
  // This is the KEY algorithm
  // =============================================
  const buildHierarchicalTree = (
    topics: TopicWithRelationsDto[],
    notes: NoteDetailsDto[]
  ): NoteTreeNode[] => {
    console.log('🌲 Building tree...');

    // Step 1: Group notes by topic ID
    const notesByTopic = new Map<number, NoteDetailsDto[]>();
    const notesWithoutTopic: NoteDetailsDto[] = [];

    notes.forEach(note => {
      if (note.topics.length === 0) {
        notesWithoutTopic.push(note);
      } else {
        note.topics.forEach(topic => {
          if (!notesByTopic.has(topic.topicID)) {
            notesByTopic.set(topic.topicID, []);
          }
          notesByTopic.get(topic.topicID)!.push(note);
        });
      }
    });

    console.log('📝 Notes grouped:', {
      byTopic: notesByTopic.size,
      withoutTopic: notesWithoutTopic.length
    });

    // Step 2: Recursive function to build topic node with children
    const buildTopicNode = (topic: TopicWithRelationsDto, depth: number = 0): NoteTreeNode => {
      // Get notes for this topic
      const topicNotes = notesByTopic.get(topic.topicID) || [];

      // Build note nodes
      const noteNodes: NoteTreeNode[] = topicNotes
        .sort((a, b) => new Date(b.modifiedDate).getTime() - new Date(a.modifiedDate).getTime())
        .map(note => ({
          key: `note-${note.notesID}`,
          title: renderNoteTitle(note),
          isNote: true,
          noteData: note,
          isLeaf: true
        }));

      // Find child topics (topics that have THIS topic as a parent)
      const childTopics = topics.filter(t => 
        t.parentTopicIDs.includes(topic.topicID)
      );

      console.log(`  📁 Topic "${topic.description}": ${childTopics.length} children, ${noteNodes.length} notes`);

      // Recursively build child topic nodes
      const childTopicNodes: NoteTreeNode[] = childTopics.map(child => 
        buildTopicNode(child, depth + 1)
      );

      // Combine notes and child topics
      const allChildren = [...noteNodes, ...childTopicNodes];

      return {
        key: `topic-${topic.topicID}`,
        title: renderTopicTitle(topic, noteNodes.length),
        topicId: topic.topicID,
        children: allChildren.length > 0 ? allChildren : undefined
      };
    };

    // Step 3: Find ROOT topics (topics with NO parents)
    const rootTopics = topics.filter(t => 
      t.parentTopicIDs.length === 0
    );

    console.log(`🌳 Root topics: ${rootTopics.length}`);

    // Step 4: Build tree from roots
    const topicChildren = rootTopics.map(topic => buildTopicNode(topic));

    // Step 5: Add "NoTopic" node if there are notes without topics
    if (notesWithoutTopic.length > 0) {
      const noTopicNotes: NoteTreeNode[] = notesWithoutTopic
        .sort((a, b) => new Date(b.modifiedDate).getTime() - new Date(a.modifiedDate).getTime())
        .map(note => ({
          key: `note-${note.notesID}`,
          title: renderNoteTitle(note),
          isNote: true,
          noteData: note,
          isLeaf: true
        }));

      topicChildren.push({
        key: 'topic-notopic',
        title: (
          <span>
            <FolderOutlined style={{ color: '#999', marginRight: 8 }} />
            <strong>NoTopic</strong> ({noTopicNotes.length})
          </span>
        ),
        children: noTopicNotes
      });
    }

    // Step 6: Count total notes
    const countNotes = (node: NoteTreeNode): number => {
      if (node.isNote) return 1;
      if (!node.children) return 0;
      return node.children.reduce((sum, child) => sum + countNotes(child), 0);
    };

    const totalNotes = topicChildren.reduce((sum, node) => sum + countNotes(node), 0);

    // Step 7: Create root node
    const rootNode: NoteTreeNode = {
      key: 'root',
      title: (
        <span>
          <FolderOpenOutlined style={{ color: '#52c41a', fontSize: 16, marginRight: 8 }} />
          <strong>All Topics</strong> ({totalNotes} notes)
        </span>
      ),
      children: topicChildren,
      selectable: false
    };

    console.log('✅ Tree complete:', { totalNotes, topicNodes: topicChildren.length });

    return [rootNode];
  };

  const renderTopicTitle = (topic: TopicWithRelationsDto, noteCount: number) => (
    <span>
      <FolderOutlined style={{ color: '#1890ff', marginRight: 8 }} />
      <strong>{topic.description}</strong>
      <span style={{ color: '#999', marginLeft: 8 }}>({noteCount})</span>
    </span>
  );

  const renderNoteTitle = (note: NoteDetailsDto) => {
    const preview = note.notes
      .replace(/<[^>]+>/g, '')  // Strip HTML
      .substring(0, 60);
    
    return (
      <span>
        <FileTextOutlined style={{ color: '#666', marginRight: 8 }} />
        {preview || 'Empty note'}
        <span style={{ color: '#999', marginLeft: 8, fontSize: 11 }}>
          {new Date(note.modifiedDate).toLocaleDateString()}
        </span>
      </span>
    );
  };

  const handleSelect = (selectedKeys: React.Key[]) => {
    if (selectedKeys.length > 0) {
      const key = selectedKeys[0] as string;
      console.log('Selected:', key);
      // TODO: Handle selection (show note details, etc.)
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 40 }}>
        <Spin size="large" />
        <div style={{ marginTop: 16 }}>Loading notes...</div>
      </div>
    );
  }

  return (
    <div style={{ padding: 16 }}>
      <Tree
        treeData={treeData}
        defaultExpandedKeys={['root']}
        expandedKeys={expandedKeys}
        onExpand={(keys) => setExpandedKeys(keys as string[])}
        onSelect={handleSelect}
        showLine
        showIcon={false}
      />
    </div>
  );
}
