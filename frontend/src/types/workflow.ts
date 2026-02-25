export enum NodeType {
  USER_INPUT = 'user_input',
  LLM = 'llm',
  TTS_TOOL = 'tts_tool',
  END = 'end',
}

export interface LLMConfig {
  model: string;
  temperature: number;
  maxTokens: number;
  systemPrompt: string;
}

export interface TTSConfig {
  voiceId: string;
  speed: number;
}

export interface NodeData extends Record<string, unknown> {
  label: string;
  config: Record<string, unknown>;
  status?: 'idle' | 'running' | 'success' | 'error';
  output?: unknown;
}

export interface Workflow {
  id: string;
  name: string;
  description?: string;
  nodes: FlowNode[];
  edges: FlowEdge[];
  viewport?: { x: number; y: number; zoom: number };
  status: string;
  created_at: string;
  updated_at: string;
}

export interface WorkflowCreate {
  name: string;
  description?: string;
  nodes: FlowNode[];
  edges: FlowEdge[];
  viewport?: { x: number; y: number; zoom: number };
}

export interface ExecutionRecord {
  id: string;
  workflow_id: string;
  status: 'pending' | 'running' | 'success' | 'failed';
  input_data?: Record<string, unknown>;
  output_data?: Record<string, unknown>;
  error_message?: string;
  started_at: string;
  completed_at?: string;
  duration_ms?: number;
}

export interface NodeExecutionLog {
  id: string;
  execution_id: string;
  node_id: string;
  node_type: string;
  status: 'pending' | 'running' | 'success' | 'failed';
  input_data?: Record<string, unknown>;
  output_data?: Record<string, unknown>;
  error_message?: string;
  started_at?: string;
  completed_at?: string;
  sequence_order: number;
}

// Re-export ReactFlow types with our data
import type { Node, Edge } from '@xyflow/react';
export type FlowNode = Node<NodeData>;
export type FlowEdge = Edge;
