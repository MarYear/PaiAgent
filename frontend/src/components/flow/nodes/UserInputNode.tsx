import { Handle, Position, type NodeProps } from '@xyflow/react';
import { MessageOutlined } from '@ant-design/icons';
import type { NodeData } from '../../../types/workflow';

export default function UserInputNode({ data }: NodeProps) {
  const nodeData = data as unknown as NodeData;
  return (
    <div className="node-card node-user-input">
      <div className="node-header" style={{ background: '#52c41a' }}>
        <MessageOutlined style={{ marginRight: 6 }} />
        <span>{nodeData.label}</span>
      </div>
      <div className="node-body">
        <span className="node-desc">工作流的起始输入</span>
      </div>
      <Handle type="source" position={Position.Right} />
    </div>
  );
}
