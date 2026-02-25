import { create } from 'zustand';
import {
  applyNodeChanges,
  applyEdgeChanges,
  addEdge,
  type OnNodesChange,
  type OnEdgesChange,
  type OnConnect,
  type Connection,
} from '@xyflow/react';
import type { FlowNode, FlowEdge, NodeData, NodeType } from '../types/workflow';
import { workflowAPI } from '../api/workflow';

let nodeIdCounter = 0;
export const getNextNodeId = () => `node_${++nodeIdCounter}`;

interface WorkflowState {
  workflowId: string | null;
  workflowName: string;
  nodes: FlowNode[];
  edges: FlowEdge[];
  dirty: boolean;

  setNodes: (nodes: FlowNode[]) => void;
  setEdges: (edges: FlowEdge[]) => void;
  onNodesChange: OnNodesChange<FlowNode>;
  onEdgesChange: OnEdgesChange;
  onConnect: OnConnect;
  addNode: (type: NodeType, position: { x: number; y: number }) => void;
  updateNodeData: (id: string, data: Partial<NodeData>) => void;

  saveWorkflow: () => Promise<void>;
  loadWorkflow: (id: string) => Promise<void>;
  createWorkflow: (name: string) => Promise<void>;
  resetCanvas: () => void;
}

const DEFAULT_NODES: FlowNode[] = [
  {
    id: 'node_start',
    type: 'user_input',
    position: { x: 80, y: 200 },
    data: { label: '用户输入', config: {} },
  },
  {
    id: 'node_end',
    type: 'end',
    position: { x: 800, y: 200 },
    data: { label: '结束', config: {} },
  },
];

export const useWorkflowStore = create<WorkflowState>((set, get) => ({
  workflowId: null,
  workflowName: '未命名工作流',
  nodes: DEFAULT_NODES,
  edges: [],
  dirty: false,

  setNodes: (nodes) => set({ nodes, dirty: true }),
  setEdges: (edges) => set({ edges, dirty: true }),

  onNodesChange: (changes) =>
    set((state) => ({
      nodes: applyNodeChanges(changes, state.nodes),
      dirty: true,
    })),

  onEdgesChange: (changes) =>
    set((state) => ({
      edges: applyEdgeChanges(changes, state.edges),
      dirty: true,
    })),

  onConnect: (connection: Connection) =>
    set((state) => ({
      edges: addEdge(
        { ...connection, animated: true, style: { stroke: '#555' } },
        state.edges,
      ),
      dirty: true,
    })),

  addNode: (type, position) => {
    const labels: Record<string, string> = {
      user_input: '用户输入',
      llm: 'LLM 大模型',
      tts_tool: '超拟人语音合成',
      end: '结束',
    };

    const defaultConfigs: Record<string, Record<string, unknown>> = {
      llm: { model: 'gpt-4', temperature: 0.7, maxTokens: 2000, systemPrompt: '' },
      tts_tool: { voiceId: '', speed: 1.0 },
    };

    const newNode: FlowNode = {
      id: getNextNodeId(),
      type,
      position,
      data: {
        label: labels[type] || type,
        config: defaultConfigs[type] || {},
      },
    };

    set((state) => ({ nodes: [...state.nodes, newNode], dirty: true }));
  },

  updateNodeData: (id, data) =>
    set((state) => ({
      nodes: state.nodes.map((n) =>
        n.id === id ? { ...n, data: { ...n.data, ...data } } : n,
      ),
      dirty: true,
    })),

  saveWorkflow: async () => {
    const { workflowId, workflowName, nodes, edges } = get();
    if (workflowId) {
      await workflowAPI.update(workflowId, { name: workflowName, nodes, edges });
    } else {
      const res = await workflowAPI.create({ name: workflowName, nodes, edges });
      set({ workflowId: res.data.id });
    }
    set({ dirty: false });
  },

  loadWorkflow: async (id) => {
    const res = await workflowAPI.getById(id);
    const w = res.data;
    nodeIdCounter = w.nodes.length + 10;
    set({
      workflowId: w.id,
      workflowName: w.name,
      nodes: w.nodes,
      edges: w.edges,
      dirty: false,
    });
  },

  createWorkflow: async (name) => {
    const nodes = [...DEFAULT_NODES];
    const res = await workflowAPI.create({ name, nodes, edges: [] });
    nodeIdCounter = nodes.length + 10;
    set({
      workflowId: res.data.id,
      workflowName: name,
      nodes,
      edges: [],
      dirty: false,
    });
  },

  resetCanvas: () => {
    nodeIdCounter = 0;
    set({
      workflowId: null,
      workflowName: '未命名工作流',
      nodes: DEFAULT_NODES,
      edges: [],
      dirty: false,
    });
  },
}));
