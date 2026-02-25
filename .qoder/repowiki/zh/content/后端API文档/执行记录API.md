# 执行记录API

<cite>
**本文档引用的文件**
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py)
- [backend/app/schemas/execution.py](file://backend/app/schemas/execution.py)
- [backend/app/models/execution.py](file://backend/app/models/execution.py)
- [backend/app/engine/executor.py](file://backend/app/engine/executor.py)
- [backend/app/engine/context.py](file://backend/app/engine/context.py)
- [backend/app/engine/handlers/base.py](file://backend/app/engine/handlers/base.py)
- [backend/app/engine/handlers/user_input_handler.py](file://backend/app/engine/handlers/user_input_handler.py)
- [backend/app/engine/handlers/llm_handler.py](file://backend/app/engine/handlers/llm_handler.py)
- [backend/app/models/workflow.py](file://backend/app/models/workflow.py)
- [backend/app/schemas/workflow.py](file://backend/app/schemas/workflow.py)
- [backend/app/database.py](file://backend/app/database.py)
- [backend/app/config.py](file://backend/app/config.py)
- [backend/app/main.py](file://backend/app/main.py)
- [frontend/src/api/execution.ts](file://frontend/src/api/execution.ts)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构概览](#架构概览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能考虑](#性能考虑)
8. [故障排除指南](#故障排除指南)
9. [结论](#结论)

## 简介

PaiAgent执行记录管理API提供了完整的执行生命周期管理功能，包括执行任务创建、状态查询、日志获取和实时事件推送。该API基于FastAPI构建，支持异步操作和SSE（Server-Sent Events）实时事件流，为用户提供了流畅的执行监控体验。

## 项目结构

后端采用分层架构设计，主要包含以下模块：

```mermaid
graph TB
subgraph "API层"
Routers[路由层]
Schemas[模式层]
end
subgraph "业务逻辑层"
Engine[引擎层]
Services[服务层]
end
subgraph "数据访问层"
Models[模型层]
Database[数据库]
end
subgraph "前端集成"
Frontend[前端API]
end
Routers --> Engine
Routers --> Models
Engine --> Models
Engine --> Services
Models --> Database
Frontend --> Routers
```

**图表来源**
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py#L1-L127)
- [backend/app/engine/executor.py](file://backend/app/engine/executor.py#L1-L200)
- [backend/app/models/execution.py](file://backend/app/models/execution.py#L1-L38)

**章节来源**
- [backend/app/main.py](file://backend/app/main.py#L1-L42)
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py#L1-L127)

## 核心组件

### 执行记录模型

执行记录系统包含两个核心数据模型：

```mermaid
erDiagram
EXECUTION_RECORDS {
string id PK
string workflow_id FK
string status
json input_data
json output_data
text error_message
datetime started_at
datetime completed_at
integer duration_ms
}
NODE_EXECUTION_LOGS {
string id PK
string execution_id FK
string node_id
string node_type
string status
json input_data
json output_data
text error_message
datetime started_at
datetime completed_at
integer sequence_order
}
WORKFLOWS {
string id PK
string name
text description
json nodes
json edges
json viewport
string status
datetime created_at
datetime updated_at
}
EXECUTION_RECORDS ||--o{ NODE_EXECUTION_LOGS : "has"
WORKFLOWS ||--o{ EXECUTION_RECORDS : "triggers"
```

**图表来源**
- [backend/app/models/execution.py](file://backend/app/models/execution.py#L8-L38)
- [backend/app/models/workflow.py](file://backend/app/models/workflow.py#L8-L26)

### 执行状态管理

执行状态采用有限状态机设计，包含以下状态转换：

```mermaid
stateDiagram-v2
[*] --> pending
pending --> running : "开始执行"
running --> success : "所有节点完成"
running --> failed : "节点执行失败"
success --> [*]
failed --> [*]
note right of running : "执行中状态<br/>持续更新"
note right of success : "执行成功<br/>包含最终输出"
note right of failed : "执行失败<br/>包含错误信息"
```

**图表来源**
- [backend/app/engine/executor.py](file://backend/app/engine/executor.py#L81-L189)
- [backend/app/models/execution.py](file://backend/app/models/execution.py#L13-L21)

**章节来源**
- [backend/app/models/execution.py](file://backend/app/models/execution.py#L1-L38)
- [backend/app/engine/executor.py](file://backend/app/engine/executor.py#L1-L200)

## 架构概览

系统采用异步事件驱动架构，支持实时事件推送和后台任务执行：

```mermaid
sequenceDiagram
participant Client as "客户端"
participant API as "执行API"
participant Executor as "工作流执行器"
participant Queue as "事件队列"
participant SSE as "SSE流"
Client->>API : POST /api/executions/run
API->>API : 创建执行记录
API->>Queue : 初始化事件队列
API->>Executor : 启动后台任务
Executor->>Executor : 执行工作流
Executor->>Queue : 发送节点开始事件
Queue->>SSE : 推送事件
SSE-->>Client : 实时事件流
Executor->>Queue : 发送节点完成事件
Executor->>Queue : 发送执行完成事件
Queue->>SSE : 推送完成事件
SSE-->>Client : 结束信号
```

**图表来源**
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py#L19-L51)
- [backend/app/engine/executor.py](file://backend/app/engine/executor.py#L65-L199)

## 详细组件分析

### 执行API端点

#### 创建执行任务
- **端点**: `POST /api/executions/run`
- **功能**: 创建新的执行任务并启动工作流执行
- **请求参数**: 
  - `workflow_id`: 工作流ID（必需）
  - `input_data`: 输入数据（可选，默认为空对象）

**章节来源**
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py#L19-L51)
- [backend/app/schemas/execution.py](file://backend/app/schemas/execution.py#L6-L8)

#### 获取执行历史
- **端点**: `GET /api/executions/{execution_id}`
- **功能**: 获取指定执行记录的详细信息
- **响应数据**: 包含执行状态、输入输出数据、时间戳等

**章节来源**
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py#L108-L116)
- [backend/app/schemas/execution.py](file://backend/app/schemas/execution.py#L11-L22)

#### 获取执行日志
- **端点**: `GET /api/executions/{execution_id}/logs`
- **功能**: 获取执行过程中的节点执行日志
- **响应数据**: 节点执行顺序、状态、输入输出等

**章节来源**
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py#L119-L126)
- [backend/app/schemas/execution.py](file://backend/app/schemas/execution.py#L25-L39)

### SSE实时事件流

#### 连接建立
- **端点**: `GET /api/executions/{execution_id}/stream`
- **媒体类型**: `text/event-stream`
- **功能**: 建立持久化的事件推送连接

#### 事件格式
系统支持多种事件类型：

| 事件类型 | 数据内容 | 触发时机 |
|---------|---------|---------|
| `node_start` | `{node_id, node_type, log_id, timestamp}` | 节点开始执行 |
| `node_complete` | `{node_id, node_type, output, timestamp}` | 节点执行成功 |
| `node_error` | `{node_id, node_type, error}` | 节点执行失败 |
| `execution_error` | `{error}` | 执行过程中发生错误 |
| `execution_complete` | `{output, audio_url, duration_ms}` | 执行完成 |

**章节来源**
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py#L82-L105)
- [backend/app/engine/executor.py](file://backend/app/engine/executor.py#L122-L197)

### 执行状态管理机制

#### 状态转换流程
```mermaid
flowchart TD
Start([开始执行]) --> Pending["状态: pending"]
Pending --> Running["状态: running<br/>设置开始时间"]
Running --> NodeExec["执行节点"]
NodeExec --> NodeSuccess{"节点成功?"}
NodeSuccess --> |是| NextNode["下一个节点"]
NodeSuccess --> |否| Fail["状态: failed<br/>记录错误"]
NextNode --> MoreNodes{"还有节点?"}
MoreNodes --> |是| NodeExec
MoreNodes --> |否| Success["状态: success<br/>设置结束时间<br/>计算持续时间"]
Success --> Complete["发送执行完成事件"]
Fail --> ErrorEvent["发送执行错误事件"]
Complete --> End([结束])
ErrorEvent --> End
```

**图表来源**
- [backend/app/engine/executor.py](file://backend/app/engine/executor.py#L81-L189)

#### 错误处理策略
- **节点级错误**: 单个节点失败不影响其他节点执行
- **执行级错误**: 节点失败导致整个执行失败
- **异常捕获**: 所有异常都会被记录并推送到事件流
- **资源清理**: 执行完成后自动清理事件队列

**章节来源**
- [backend/app/engine/executor.py](file://backend/app/engine/executor.py#L150-L170)

### 数据模型详细说明

#### ExecutionRunRequest
- `workflow_id`: 字符串，工作流唯一标识
- `input_data`: 对象，执行输入数据，默认空对象

#### ExecutionResponse
- `id`: 字符串，执行记录唯一标识
- `workflow_id`: 字符串，关联的工作流ID
- `status`: 字符串，执行状态（pending/running/success/failed）
- `input_data`: 对象或null，输入数据
- `output_data`: 对象或null，输出数据
- `error_message`: 字符串或null，错误信息
- `started_at`: 日期时间，开始执行时间
- `completed_at`: 日期时间或null，完成时间
- `duration_ms`: 整数或null，执行时长（毫秒）

#### NodeLogResponse
- `id`: 字符串，日志记录唯一标识
- `execution_id`: 字符串，关联的执行记录ID
- `node_id`: 字符串，节点唯一标识
- `node_type`: 字符串，节点类型
- `status`: 字符串，节点执行状态
- `input_data`: 对象或null，输入数据
- `output_data`: 对象或null，输出数据
- `error_message`: 字符串或null，错误信息
- `started_at`: 日期时间或null，开始时间
- `completed_at`: 日期时间或null，完成时间
- `sequence_order`: 整数，执行顺序

**章节来源**
- [backend/app/schemas/execution.py](file://backend/app/schemas/execution.py#L6-L39)

### 工作流模板关系

执行记录与工作流模板存在一对多关系：

```mermaid
erDiagram
WORKFLOW {
string id PK
string name
json nodes
json edges
string status
datetime created_at
datetime updated_at
}
EXECUTION_RECORD {
string id PK
string workflow_id FK
string status
json input_data
json output_data
datetime started_at
datetime completed_at
integer duration_ms
}
WORKFLOW ||--o{ EXECUTION_RECORD : "creates"
```

**图表来源**
- [backend/app/models/workflow.py](file://backend/app/models/workflow.py#L8-L26)
- [backend/app/models/execution.py](file://backend/app/models/execution.py#L8-L22)

**章节来源**
- [backend/app/models/workflow.py](file://backend/app/models/workflow.py#L1-L26)
- [backend/app/models/execution.py](file://backend/app/models/execution.py#L1-L38)

## 依赖关系分析

系统采用模块化设计，各组件间依赖关系清晰：

```mermaid
graph TB
subgraph "外部依赖"
FastAPI[FastAPI框架]
SQLAlchemy[SQLAlchemy ORM]
AsyncIO[异步I/O]
end
subgraph "内部模块"
Routers[routers/execution.py]
Schemas[schemas/execution.py]
Models[models/execution.py]
Engine[engine/executor.py]
Handlers[engine/handlers/*]
Database[database.py]
Config[config.py]
end
FastAPI --> Routers
Routers --> Schemas
Routers --> Models
Routers --> Engine
Engine --> Handlers
Engine --> Database
Database --> SQLAlchemy
Config --> FastAPI
```

**图表来源**
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py#L1-L127)
- [backend/app/engine/executor.py](file://backend/app/engine/executor.py#L1-L200)
- [backend/app/database.py](file://backend/app/database.py#L1-L26)

**章节来源**
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py#L1-L127)
- [backend/app/engine/executor.py](file://backend/app/engine/executor.py#L1-L200)

## 性能考虑

### 异步执行优化
- 使用异步数据库连接池减少I/O等待
- 事件队列采用异步队列避免阻塞
- 后台任务独立执行不阻塞主请求线程

### 内存管理
- 事件队列在执行完成后自动清理
- 数据库会话正确关闭避免内存泄漏
- 大对象及时释放避免内存累积

### 缓存策略
- 配置文件使用LRU缓存
- 数据库连接池复用连接
- 日志数据按需查询避免全量加载

## 故障排除指南

### 常见问题及解决方案

#### 执行流不存在
**症状**: 访问 `/api/executions/{execution_id}/stream` 返回404
**原因**: 执行未启动或已结束
**解决**: 确保先调用执行创建接口，检查执行ID有效性

#### 节点执行失败
**症状**: 执行状态变为failed，包含错误信息
**原因**: 节点类型未知或节点执行异常
**解决**: 检查工作流节点配置，查看错误日志详情

#### SSE连接中断
**症状**: 事件流意外断开
**原因**: 客户端网络问题或服务器重启
**解决**: 实现自动重连机制，使用last-event-id恢复

### 调试建议

1. **启用调试模式**: 设置 `debug=True` 查看详细日志
2. **检查数据库连接**: 确认SQLite数据库文件可写
3. **验证API端点**: 使用Swagger UI测试各个端点
4. **监控事件队列**: 检查事件队列是否正常工作

**章节来源**
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py#L82-L105)
- [backend/app/engine/executor.py](file://backend/app/engine/executor.py#L150-L170)

## 结论

PaiAgent执行记录管理API提供了完整的执行生命周期管理功能，具有以下特点：

1. **完整的执行管理**: 支持执行创建、状态查询、日志获取和实时事件推送
2. **实时监控能力**: 基于SSE的实时事件流，提供流畅的用户体验
3. **健壮的状态管理**: 清晰的状态转换和错误处理机制
4. **模块化设计**: 清晰的分层架构便于维护和扩展
5. **异步性能优化**: 采用异步编程模型提升系统性能

该API为PaiAgent平台提供了强大的执行管理能力，支持复杂的工作流执行和实时监控需求。