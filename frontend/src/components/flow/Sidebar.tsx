import React from 'react';
import { MessageOutlined, RobotOutlined, AudioOutlined, StopOutlined } from '@ant-design/icons';
import { NodeType } from '../../types/workflow';

interface SidebarItem {
  type: NodeType;
  label: string;
  icon: React.ReactNode;
  color: string;
  description: string;
}

const NODE_ITEMS: SidebarItem[] = [
  {
    type: NodeType.LLM,
    label: 'LLM 大模型',
    icon: <RobotOutlined />,
    color: '#1677ff',
    description: '调用大语言模型生成文本',
  },
  {
    type: NodeType.TTS_TOOL,
    label: '语音合成',
    icon: <AudioOutlined />,
    color: '#722ed1',
    description: '将文本转为超拟人语音',
  },
  {
    type: NodeType.USER_INPUT,
    label: '用户输入',
    icon: <MessageOutlined />,
    color: '#52c41a',
    description: '工作流起始输入节点',
  },
  {
    type: NodeType.END,
    label: '结束',
    icon: <StopOutlined />,
    color: '#ff4d4f',
    description: '工作流结束节点',
  },
];

const Sidebar: React.FC = () => {
  const onDragStart = (event: React.DragEvent, nodeType: string) => {
    event.dataTransfer.setData('application/paiagent-node', nodeType);
    event.dataTransfer.effectAllowed = 'move';
  };

  return (
    <div className="sidebar">
      <div className="sidebar-title">节点面板</div>
      <div className="sidebar-section">
        <div className="sidebar-section-title">大模型</div>
        {NODE_ITEMS.filter((n) => n.type === NodeType.LLM).map((item) => (
          <div
            key={item.type}
            className="sidebar-node-card"
            draggable
            onDragStart={(e) => onDragStart(e, item.type)}
          >
            <div className="sidebar-node-icon" style={{ color: item.color }}>
              {item.icon}
            </div>
            <div className="sidebar-node-info">
              <div className="sidebar-node-label">{item.label}</div>
              <div className="sidebar-node-desc">{item.description}</div>
            </div>
          </div>
        ))}
      </div>
      <div className="sidebar-section">
        <div className="sidebar-section-title">工具</div>
        {NODE_ITEMS.filter((n) => n.type === NodeType.TTS_TOOL).map((item) => (
          <div
            key={item.type}
            className="sidebar-node-card"
            draggable
            onDragStart={(e) => onDragStart(e, item.type)}
          >
            <div className="sidebar-node-icon" style={{ color: item.color }}>
              {item.icon}
            </div>
            <div className="sidebar-node-info">
              <div className="sidebar-node-label">{item.label}</div>
              <div className="sidebar-node-desc">{item.description}</div>
            </div>
          </div>
        ))}
      </div>
      <div className="sidebar-section">
        <div className="sidebar-section-title">控制</div>
        {NODE_ITEMS.filter((n) => [NodeType.USER_INPUT, NodeType.END].includes(n.type)).map(
          (item) => (
            <div
              key={item.type}
              className="sidebar-node-card"
              draggable
              onDragStart={(e) => onDragStart(e, item.type)}
            >
              <div className="sidebar-node-icon" style={{ color: item.color }}>
                {item.icon}
              </div>
              <div className="sidebar-node-info">
                <div className="sidebar-node-label">{item.label}</div>
                <div className="sidebar-node-desc">{item.description}</div>
              </div>
            </div>
          ),
        )}
      </div>
    </div>
  );
};

export default Sidebar;
