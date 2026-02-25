import client from './client';
import type { Workflow, WorkflowCreate } from '../types/workflow';

interface WorkflowListResponse {
  items: Workflow[];
  total: number;
}

export const workflowAPI = {
  getAll: (page = 1, limit = 20) =>
    client.get<WorkflowListResponse>('/api/workflows', { params: { page, limit } }),

  getById: (id: string) =>
    client.get<Workflow>(`/api/workflows/${id}`),

  create: (data: WorkflowCreate) =>
    client.post<Workflow>('/api/workflows', data),

  update: (id: string, data: Partial<WorkflowCreate>) =>
    client.put<Workflow>(`/api/workflows/${id}`, data),

  delete: (id: string) =>
    client.delete(`/api/workflows/${id}`),
};
