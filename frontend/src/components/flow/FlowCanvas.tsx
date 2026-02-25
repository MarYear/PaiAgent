import React, { useCallback, useRef } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  ReactFlowProvider,
  useReactFlow,
  type NodeTypes,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import { useWorkflowStore } from '../../stores/workflowStore';
import { getNextNodeId } from '../../stores/workflowStore';
import UserInputNode from './nodes/UserInputNode';
import LLMNode from './nodes/LLMNode';
import TTSToolNode from './nodes/TTSToolNode';
import EndNode from './nodes/EndNode';
import type { NodeType } from '../../types/workflow';

const nodeTypes: NodeTypes = {
  user_input: UserInputNode,
  llm: LLMNode,
  tts_tool: TTSToolNode,
  end: EndNode,
};

const defaultLabels: Record<string, string> = {
  user_input: '用户输入',
  llm: 'LLM 大模型',
  tts_tool: '超拟人语音合成',
  end: '结束',
};

const defaultConfigs: Record<string, Record<string, unknown>> = {
  llm: { model: 'gpt-4', temperature: 0.7, maxTokens: 2000, systemPrompt: '' },
  tts_tool: { voiceId: '', speed: 1.0 },
};

function FlowCanvasInner() {
  const reactFlowWrapper = useRef<HTMLDivElement>(null);
  const { screenToFlowPosition } = useReactFlow();
  const { nodes, edges, onNodesChange, onEdgesChange, onConnect } =
    useWorkflowStore();

  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();
      const type = event.dataTransfer.getData('application/paiagent-node') as NodeType;
      if (!type) return;

      const position = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });

      const newNode = {
        id: getNextNodeId(),
        type,
        position,
        data: {
          label: defaultLabels[type] || type,
          config: defaultConfigs[type] || {},
        },
      };

      useWorkflowStore.getState().setNodes([...nodes, newNode]);
    },
    [nodes, screenToFlowPosition],
  );

  return (
    <div ref={reactFlowWrapper} className="flow-canvas">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onDragOver={onDragOver}
        onDrop={onDrop}
        nodeTypes={nodeTypes}
        fitView
        deleteKeyCode={['Backspace', 'Delete']}
        proOptions={{ hideAttribution: true }}
      >
        <Background gap={16} size={1} />
        <Controls />
        <MiniMap
          nodeStrokeWidth={3}
          pannable
          zoomable
          style={{ width: 140, height: 100 }}
        />
      </ReactFlow>
    </div>
  );
}

export default function FlowCanvas() {
  return (
    <ReactFlowProvider>
      <FlowCanvasInner />
    </ReactFlowProvider>
  );
}
