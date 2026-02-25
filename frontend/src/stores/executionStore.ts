import { create } from 'zustand';
import type { ExecutionRecord, NodeExecutionLog } from '../types/workflow';
import { executionAPI } from '../api/execution';

interface ExecutionState {
  currentExecution: ExecutionRecord | null;
  nodeLogs: NodeExecutionLog[];
  isRunning: boolean;
  audioUrl: string | null;

  startExecution: (workflowId: string, inputData: Record<string, unknown>) => Promise<void>;
  reset: () => void;
}

export const useExecutionStore = create<ExecutionState>((set, get) => ({
  currentExecution: null,
  nodeLogs: [],
  isRunning: false,
  audioUrl: null,

  startExecution: async (workflowId, inputData) => {
    set({ isRunning: true, nodeLogs: [], audioUrl: null, currentExecution: null });

    try {
      const res = await executionAPI.run(workflowId, inputData);
      const execution = res.data;
      set({ currentExecution: execution });

      const sse = executionAPI.createSSE(execution.id);

      sse.addEventListener('node_start', (e) => {
        const data = JSON.parse(e.data);
        set((state) => ({
          nodeLogs: [
            ...state.nodeLogs,
            {
              id: data.log_id || data.node_id,
              execution_id: execution.id,
              node_id: data.node_id,
              node_type: data.node_type,
              status: 'running',
              started_at: data.timestamp,
              sequence_order: state.nodeLogs.length,
            },
          ],
        }));
      });

      sse.addEventListener('node_complete', (e) => {
        const data = JSON.parse(e.data);
        set((state) => ({
          nodeLogs: state.nodeLogs.map((log) =>
            log.node_id === data.node_id
              ? { ...log, status: 'success' as const, output_data: data.output, completed_at: data.timestamp }
              : log,
          ),
        }));
      });

      sse.addEventListener('node_error', (e) => {
        const data = JSON.parse(e.data);
        set((state) => ({
          nodeLogs: state.nodeLogs.map((log) =>
            log.node_id === data.node_id
              ? { ...log, status: 'failed' as const, error_message: data.error }
              : log,
          ),
        }));
      });

      sse.addEventListener('execution_complete', (e) => {
        const data = JSON.parse(e.data);
        set({
          isRunning: false,
          audioUrl: data.audio_url || null,
          currentExecution: {
            ...execution,
            status: 'success',
            output_data: data.output,
          },
        });
        sse.close();
      });

      sse.addEventListener('execution_error', (e) => {
        const data = JSON.parse(e.data);
        set({
          isRunning: false,
          currentExecution: {
            ...execution,
            status: 'failed',
            error_message: data.error,
          },
        });
        sse.close();
      });

      sse.onerror = () => {
        if (get().isRunning) {
          set({ isRunning: false });
        }
        sse.close();
      };
    } catch {
      set({ isRunning: false });
    }
  },

  reset: () =>
    set({ currentExecution: null, nodeLogs: [], isRunning: false, audioUrl: null }),
}));
