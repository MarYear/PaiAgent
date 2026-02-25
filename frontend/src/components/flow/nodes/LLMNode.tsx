import { useState } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { RobotOutlined, SettingOutlined } from '@ant-design/icons';
import { Popover, Select, Slider, InputNumber, Input } from 'antd';
import { useWorkflowStore } from '../../../stores/workflowStore';
import type { NodeData } from '../../../types/workflow';

const { TextArea } = Input;

export default function LLMNode({ id, data }: NodeProps) {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const nodeData = data as unknown as NodeData;
  const config = nodeData.config as {
    model?: string;
    temperature?: number;
    maxTokens?: number;
    systemPrompt?: string;
  };
  const updateNodeData = useWorkflowStore((s) => s.updateNodeData);

  const updateConfig = (key: string, value: unknown) => {
    updateNodeData(id, { config: { ...nodeData.config, [key]: value } });
  };

  const configPanel = (
    <div style={{ width: 260 }} onClick={(e) => e.stopPropagation()}>
      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 12, color: '#888', marginBottom: 4 }}>模型</div>
        <Select
          value={config.model || 'gpt-4'}
          onChange={(v) => updateConfig('model', v)}
          style={{ width: '100%' }}
          size="small"
          options={[
            { label: 'GPT-4', value: 'gpt-4' },
            { label: 'GPT-4o', value: 'gpt-4o' },
            { label: 'GPT-3.5 Turbo', value: 'gpt-3.5-turbo' },
          ]}
        />
      </div>
      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 12, color: '#888', marginBottom: 4 }}>
          温度 ({config.temperature ?? 0.7})
        </div>
        <Slider
          min={0}
          max={2}
          step={0.1}
          value={config.temperature ?? 0.7}
          onChange={(v) => updateConfig('temperature', v)}
        />
      </div>
      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 12, color: '#888', marginBottom: 4 }}>最大 Token</div>
        <InputNumber
          min={100}
          max={8000}
          value={config.maxTokens ?? 2000}
          onChange={(v) => updateConfig('maxTokens', v)}
          style={{ width: '100%' }}
          size="small"
        />
      </div>
      <div>
        <div style={{ fontSize: 12, color: '#888', marginBottom: 4 }}>系统提示词</div>
        <TextArea
          rows={3}
          placeholder="可选：指定 AI 角色和行为"
          value={config.systemPrompt || ''}
          onChange={(e) => updateConfig('systemPrompt', e.target.value)}
          size="small"
        />
      </div>
    </div>
  );

  return (
    <div className="node-card node-llm">
      <div className="node-header" style={{ background: '#1677ff' }}>
        <RobotOutlined style={{ marginRight: 6 }} />
        <span style={{ flex: 1 }}>{nodeData.label}</span>
        <Popover
          content={configPanel}
          title="LLM 配置"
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
          <span className="field-label">模型</span>
          <span className="field-value">{config.model || 'gpt-4'}</span>
        </div>
        <div className="node-field">
          <span className="field-label">温度</span>
          <span className="field-value">{config.temperature ?? 0.7}</span>
        </div>
      </div>
      <Handle type="target" position={Position.Left} />
      <Handle type="source" position={Position.Right} />
    </div>
  );
}
