import { useState } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { AudioOutlined, SettingOutlined } from '@ant-design/icons';
import { Popover, Input, Slider } from 'antd';
import { useWorkflowStore } from '../../../stores/workflowStore';
import type { NodeData } from '../../../types/workflow';

export default function TTSToolNode({ id, data }: NodeProps) {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const nodeData = data as unknown as NodeData;
  const config = nodeData.config as { voiceId?: string; speed?: number };
  const updateNodeData = useWorkflowStore((s) => s.updateNodeData);

  const updateConfig = (key: string, value: unknown) => {
    updateNodeData(id, { config: { ...nodeData.config, [key]: value } });
  };

  const configPanel = (
    <div style={{ width: 240 }} onClick={(e) => e.stopPropagation()}>
      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 12, color: '#888', marginBottom: 4 }}>语音 ID (Fish Audio)</div>
        <Input
          placeholder="输入 Fish Audio 语音 ID"
          value={config.voiceId || ''}
          onChange={(e) => updateConfig('voiceId', e.target.value)}
          size="small"
        />
      </div>
      <div>
        <div style={{ fontSize: 12, color: '#888', marginBottom: 4 }}>
          语速 ({config.speed ?? 1.0}x)
        </div>
        <Slider
          min={0.5}
          max={2.0}
          step={0.1}
          value={config.speed ?? 1.0}
          onChange={(v) => updateConfig('speed', v)}
        />
      </div>
    </div>
  );

  return (
    <div className="node-card node-tts">
      <div className="node-header" style={{ background: '#722ed1' }}>
        <AudioOutlined style={{ marginRight: 6 }} />
        <span style={{ flex: 1 }}>{nodeData.label}</span>
        <Popover
          content={configPanel}
          title="TTS 配置"
          trigger="click"
          open={popoverOpen}
          onOpenChange={setPopoverOpen}
          placement="right"
        >
          <SettingOutlined
            style={{ cursor: 'pointer', fontSize: 13 }}
            onClick={(e) => e.stopPropagation()}
          />
        </Popover>
      </div>
      <div className="node-body">
        <div className="node-field">
          <span className="field-label">语音ID</span>
          <span className="field-value">{config.voiceId || '默认'}</span>
        </div>
        <div className="node-field">
          <span className="field-label">速度</span>
          <span className="field-value">{config.speed ?? 1.0}x</span>
        </div>
      </div>
      <Handle type="target" position={Position.Left} />
      <Handle type="source" position={Position.Right} />
    </div>
  );
}
