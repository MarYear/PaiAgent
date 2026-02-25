import client from './client';
import type { ExecutionRecord, NodeExecutionLog } from '../types/workflow';

export const executionAPI = {
  run: (workflowId: string, inputData: Record<string, unknown>) =>
    client.post<ExecutionRecord>('/api/executions/run', {
      workflow_id: workflowId,
      input_data: inputData,
    }),

  getStatus: (executionId: string) =>
    client.get<ExecutionRecord>(`/api/executions/${executionId}`),

  getLogs: (executionId: string) =>
    client.get<NodeExecutionLog[]>(`/api/executions/${executionId}/logs`),

  createSSE: (executionId: string): EventSource => {
    const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
    return new EventSource(`${baseURL}/api/executions/${executionId}/stream`);
  },
};
