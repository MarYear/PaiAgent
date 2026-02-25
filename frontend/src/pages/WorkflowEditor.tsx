import React, { useState } from 'react';
import { Button, Input, Space, message } from 'antd';
import {
  SaveOutlined,
  BugOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import FlowCanvas from '../components/flow/FlowCanvas';
import Sidebar from '../components/flow/Sidebar';
import DebugDrawer from '../components/flow/DebugDrawer';
import { useWorkflowStore } from '../stores/workflowStore';

const WorkflowEditor: React.FC = () => {
  const [debugOpen, setDebugOpen] = useState(false);
  const { workflowName, dirty, saveWorkflow } = useWorkflowStore();
  const [name, setName] = useState(workflowName);

  const handleSave = async () => {
    try {
      useWorkflowStore.setState({ workflowName: name });
      await saveWorkflow();
      message.success('保存成功');
    } catch {
      message.error('保存失败');
    }
  };

  return (
    <div className="workflow-editor">
      <div className="editor-header">
        <Space>
          <PlusOutlined style={{ fontSize: 20, color: '#1677ff' }} />
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            variant="borderless"
            style={{ fontSize: 16, fontWeight: 600, width: 240 }}
          />
          {dirty && <span className="unsaved-badge">未保存</span>}
        </Space>
        <Space>
          <Button icon={<SaveOutlined />} onClick={handleSave}>
            保存
          </Button>
          <Button
            type="primary"
            icon={<BugOutlined />}
            onClick={() => setDebugOpen(true)}
          >
            调试
          </Button>
        </Space>
      </div>
      <div className="editor-body">
        <Sidebar />
        <FlowCanvas />
      </div>
      <DebugDrawer open={debugOpen} onClose={() => setDebugOpen(false)} />
    </div>
  );
};

export default WorkflowEditor;
