import { Handle, Position, type NodeProps } from '@xyflow/react';
import { StopOutlined } from '@ant-design/icons';
import type { NodeData } from '../../../types/workflow';

export default function EndNode({ data }: NodeProps) {
  const nodeData = data as unknown as NodeData;
  return (
    <div className="node-card node-end">
      <div className="node-header" style={{ background: '#ff4d4f' }}>
        <StopOutlined style={{ marginRight: 6 }} />
        <span>{nodeData.label}</span>
      </div>
      <div className="node-body">
        <span className="node-desc">汇总并输出结果</span>
      </div>
      <Handle type="target" position={Position.Left} />
    </div>
  );
}
