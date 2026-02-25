import React, { useState } from 'react';
import { Drawer, Input, Button, Steps, Alert, Collapse } from 'antd';
import {
  BugOutlined,
  PlayCircleOutlined,
  CheckCircleOutlined,
  LoadingOutlined,
  CloseCircleOutlined,
  ClockCircleOutlined,
} from '@ant-design/icons';
import { useWorkflowStore } from '../../stores/workflowStore';
import { useExecutionStore } from '../../stores/executionStore';
import AudioPlayer from '../common/AudioPlayer';

const { TextArea } = Input;

interface DebugDrawerProps {
  open: boolean;
  onClose: () => void;
}

const statusIcon = (status?: string) => {
  switch (status) {
    case 'running':
      return <LoadingOutlined style={{ color: '#1677ff' }} />;
    case 'success':
      return <CheckCircleOutlined style={{ color: '#52c41a' }} />;
    case 'failed':
      return <CloseCircleOutlined style={{ color: '#ff4d4f' }} />;
    default:
      return <ClockCircleOutlined style={{ color: '#d9d9d9' }} />;
  }
};

const DebugDrawer: React.FC<DebugDrawerProps> = ({ open, onClose }) => {
  const [inputText, setInputText] = useState('');
  const { workflowId, saveWorkflow } = useWorkflowStore();
  const {
    isRunning,
    nodeLogs,
    audioUrl,
    currentExecution,
    startExecution,
    reset,
  } = useExecutionStore();

  const handleRun = async () => {
    if (!inputText.trim()) return;

    let wfId = workflowId;
    if (!wfId) {
      await saveWorkflow();
      wfId = useWorkflowStore.getState().workflowId;
    }
    if (!wfId) return;

    await startExecution(wfId, { prompt: inputText });
  };

  const handleRerun = () => {
    reset();
    setInputText('');
  };

  return (
    <Drawer
      title={
        <span>
          <BugOutlined style={{ marginRight: 8 }} />
          调试运行
        </span>
      }
      placement="right"
      width={480}
      open={open}
      onClose={onClose}
      mask={false}
    >
      <div className="debug-section">
        <div className="debug-label">输入内容</div>
        <TextArea
          rows={4}
          placeholder="请输入测试文本，例如：讲一个关于 AI 的故事"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          disabled={isRunning}
        />
        <div className="debug-actions">
          <Button
            type="primary"
            icon={<PlayCircleOutlined />}
            onClick={handleRun}
            loading={isRunning}
            disabled={!inputText.trim()}
            block
          >
            {isRunning ? '执行中...' : '开始执行'}
          </Button>
          {currentExecution && !isRunning && (
            <Button onClick={handleRerun} style={{ marginTop: 8 }} block>
              重新运行
            </Button>
          )}
        </div>
      </div>

      {nodeLogs.length > 0 && (
        <div className="debug-section">
          <div className="debug-label">执行进度</div>
          <Steps
            direction="vertical"
            size="small"
            current={nodeLogs.filter((l) => l.status === 'success').length - 1}
            items={nodeLogs.map((log) => ({
              title: log.node_type === 'user_input' ? '用户输入' :
                     log.node_type === 'llm' ? 'LLM 大模型' :
                     log.node_type === 'tts_tool' ? '语音合成' :
                     log.node_type === 'end' ? '结束' : log.node_type,
              icon: statusIcon(log.status),
              description: log.error_message || undefined,
            }))}
          />
        </div>
      )}

      {currentExecution?.status === 'failed' && (
        <Alert
          type="error"
          message="执行失败"
          description={currentExecution.error_message}
          showIcon
          style={{ marginBottom: 16 }}
        />
      )}

      {audioUrl && (
        <div className="debug-section">
          <div className="debug-label">AI 播客音频</div>
          <AudioPlayer src={audioUrl} />
        </div>
      )}

      {nodeLogs.length > 0 && (
        <div className="debug-section">
          <Collapse
            size="small"
            items={[
              {
                key: 'logs',
                label: '执行日志详情',
                children: (
                  <div className="debug-logs">
                    {nodeLogs.map((log, i) => (
                      <div key={i} className="debug-log-item">
                        <div className="log-header">
                          {statusIcon(log.status)}
                          <span className="log-node-type">{log.node_type}</span>
                          <span className="log-node-id">{log.node_id}</span>
                        </div>
                        {log.output_data && (
                          <pre className="log-data">
                            {JSON.stringify(log.output_data, null, 2)}
                          </pre>
                        )}
                      </div>
                    ))}
                  </div>
                ),
              },
            ]}
          />
        </div>
      )}
    </Drawer>
  );
};

export default DebugDrawer;
