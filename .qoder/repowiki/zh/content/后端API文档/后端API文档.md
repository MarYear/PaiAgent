# 后端API文档

<cite>
**本文档引用的文件**
- [backend/app/main.py](file://backend/app/main.py)
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py)
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py)
- [backend/app/models/workflow.py](file://backend/app/models/workflow.py)
- [backend/app/models/execution.py](file://backend/app/models/execution.py)
- [backend/app/schemas/workflow.py](file://backend/app/schemas/workflow.py)
- [backend/app/schemas/execution.py](file://backend/app/schemas/execution.py)
- [backend/app/config.py](file://backend/app/config.py)
- [backend/app/database.py](file://backend/app/database.py)
- [backend/app/engine/executor.py](file://backend/app/engine/executor.py)
- [backend/app/engine/context.py](file://backend/app/engine/context.py)
- [backend/.env.example](file://backend/.env.example)
- [backend/requirements.txt](file://backend/requirements.txt)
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
10. [附录](#附录)

## 简介

PaiAgent是一个基于FastAPI构建的智能工作流管理系统，提供了完整的RESTful API接口。该系统支持工作流的创建、管理和执行，具备实时流式输出功能，适用于构建复杂的AI应用工作流。

本API文档详细描述了所有HTTP端点，包括：
- 工作流管理API：GET/POST/PUT/DELETE `/api/workflows`
- 执行记录API：GET/POST `/api/executions`
- 健康检查API：GET `/api/health`

## 项目结构

PaiAgent后端采用模块化设计，主要包含以下核心目录：

```mermaid
graph TB
subgraph "后端应用结构"
A[app/] --> B[routers/]
A --> C[schemas/]
A --> D[models/]
A --> E[engine/]
A --> F[services/]
A --> G[config.py]
A --> H[database.py]
A --> I[main.py]
B --> B1[workflow.py]
B --> B2[execution.py]
C --> C1[workflow.py]
C --> C2[execution.py]
D --> D1[workflow.py]
D --> D2[execution.py]
E --> E1[executor.py]
E --> E2[context.py]
E --> E3[handlers/]
end
```

**图表来源**
- [backend/app/main.py](file://backend/app/main.py#L1-L42)
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L1-L82)
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py#L1-L127)

**章节来源**
- [backend/app/main.py](file://backend/app/main.py#L1-L42)
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L1-L82)
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py#L1-L127)

## 核心组件

### 数据模型架构

系统采用SQLAlchemy ORM进行数据持久化，主要包含两个核心实体：

```mermaid
erDiagram
WORKFLOW {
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
EXECUTION_RECORD {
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
NODE_EXECUTION_LOG {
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
WORKFLOW ||--o{ EXECUTION_RECORD : "has"
EXECUTION_RECORD ||--o{ NODE_EXECUTION_LOG : "generates"
```

**图表来源**
- [backend/app/models/workflow.py](file://backend/app/models/workflow.py#L8-L26)
- [backend/app/models/execution.py](file://backend/app/models/execution.py#L8-L38)

### API路由架构

```mermaid
graph LR
subgraph "API路由"
A[主应用] --> B[工作流路由]
A --> C[执行路由]
B --> B1[POST /api/workflows]
B --> B2[GET /api/workflows]
B --> B3[GET /api/workflows/{id}]
B --> B4[PUT /api/workflows/{id}]
B --> B5[DELETE /api/workflows/{id}]
C --> C1[POST /api/executions/run]
C --> C2[GET /api/executions/{id}]
C --> C3[GET /api/executions/{id}/stream]
C --> C4[GET /api/executions/{id}/logs]
A --> D[GET /api/health]
end
```

**图表来源**
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L13-L82)
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py#L13-L127)
- [backend/app/main.py](file://backend/app/main.py#L39-L42)

**章节来源**
- [backend/app/models/workflow.py](file://backend/app/models/workflow.py#L1-L26)
- [backend/app/models/execution.py](file://backend/app/models/execution.py#L1-L38)
- [backend/app/schemas/workflow.py](file://backend/app/schemas/workflow.py#L1-L40)
- [backend/app/schemas/execution.py](file://backend/app/schemas/execution.py#L1-L39)

## 架构概览

PaiAgent采用分层架构设计，确保关注点分离和代码可维护性：

```mermaid
graph TB
subgraph "客户端层"
A[前端应用]
B[HTTP客户端]
end
subgraph "API网关层"
C[FastAPI应用]
D[CORS中间件]
E[静态文件服务]
end
subgraph "业务逻辑层"
F[路由处理器]
G[工作流执行器]
H[上下文管理器]
end
subgraph "数据访问层"
I[SQLAlchemy ORM]
J[异步数据库连接]
K[SQLite数据库]
end
subgraph "外部服务"
L[OpenAI API]
M[Fish Audio TTS]
end
A --> C
B --> C
C --> F
F --> G
G --> H
G --> I
I --> J
J --> K
G --> L
G --> M
```

**图表来源**
- [backend/app/main.py](file://backend/app/main.py#L1-L42)
- [backend/app/engine/executor.py](file://backend/app/engine/executor.py#L56-L200)
- [backend/app/database.py](file://backend/app/database.py#L1-L26)

## 详细组件分析

### 工作流管理API

#### 创建工作流

**端点**: `POST /api/workflows`

**请求参数**:
- 请求体: `WorkflowCreate` 模型
  - `name`: 字符串，必填，工作流名称
  - `description`: 字符串，可选，工作流描述
  - `nodes`: 数组，可选，节点定义列表
  - `edges`: 数组，可选，连接关系列表
  - `viewport`: 对象，可选，视口配置

**响应格式**:
- 成功: `WorkflowResponse` 模型
- 错误: HTTP 422 验证错误

**状态码**:
- 201: 创建成功
- 400: 请求参数无效
- 422: 数据验证失败

**请求示例**:
```json
{
  "name": "语音助手工作流",
  "description": "处理用户语音输入并生成回复",
  "nodes": [
    {
      "id": "user_input_1",
      "type": "user_input",
      "data": {
        "config": {}
      }
    },
    {
      "id": "llm_1",
      "type": "llm",
      "data": {
        "config": {
          "model": "gpt-3.5-turbo"
        }
      }
    }
  ],
  "edges": [
    {
      "source": "user_input_1",
      "target": "llm_1"
    }
  ]
}
```

**响应示例**:
```json
{
  "id": "uuid-string",
  "name": "语音助手工作流",
  "description": "处理用户语音输入并生成回复",
  "nodes": [...],
  "edges": [...],
  "viewport": null,
  "status": "draft",
  "created_at": "2024-01-01T00:00:00Z",
  "updated_at": "2024-01-01T00:00:00Z"
}
```

#### 获取工作流列表

**端点**: `GET /api/workflows`

**查询参数**:
- `page`: 整数，默认1，页码
- `limit`: 整数，默认20，每页数量

**响应格式**:
- `WorkflowListResponse` 模型
  - `items`: `WorkflowResponse[]` 工作流数组
  - `total`: 整数，总数

**状态码**:
- 200: 查询成功
- 400: 参数无效

**响应示例**:
```json
{
  "items": [
    {
      "id": "uuid-string",
      "name": "语音助手工作流",
      "description": "处理用户语音输入并生成回复",
      "nodes": [],
      "edges": [],
      "viewport": null,
      "status": "draft",
      "created_at": "2024-01-01T00:00:00Z",
      "updated_at": "2024-01-01T00:00:00Z"
    }
  ],
  "total": 1
}
```

#### 获取单个工作流

**端点**: `GET /api/workflows/{workflow_id}`

**路径参数**:
- `workflow_id`: 字符串，工作流ID

**状态码**:
- 200: 查询成功
- 404: 工作流不存在

#### 更新工作流

**端点**: `PUT /api/workflows/{workflow_id}`

**路径参数**:
- `workflow_id`: 字符串，工作流ID

**请求体**: `WorkflowUpdate` 模型
- `name`: 字符串，可选
- `description`: 字符串，可选
- `nodes`: 数组，可选
- `edges`: 数组，可选
- `viewport`: 对象，可选
- `status`: 字符串，可选

**状态码**:
- 200: 更新成功
- 404: 工作流不存在
- 400: 参数无效

#### 删除工作流

**端点**: `DELETE /api/workflows/{workflow_id}`

**路径参数**:
- `workflow_id`: 字符串，工作流ID

**响应格式**:
```json
{
  "message": "Workflow deleted"
}
```

**状态码**:
- 200: 删除成功
- 404: 工作流不存在

**章节来源**
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L16-L82)
- [backend/app/schemas/workflow.py](file://backend/app/schemas/workflow.py#L6-L40)
- [backend/app/models/workflow.py](file://backend/app/models/workflow.py#L8-L26)

### 执行记录API

#### 运行工作流

**端点**: `POST /api/executions/run`

**请求参数**:
- 请求体: `ExecutionRunRequest` 模型
  - `workflow_id`: 字符串，必填，工作流ID
  - `input_data`: 对象，可选，输入数据

**响应格式**:
- `ExecutionResponse` 模型
  - `id`: 字符串，执行ID
  - `workflow_id`: 字符串，工作流ID
  - `status`: 字符串，执行状态
  - `input_data`: 对象，输入数据
  - `output_data`: 对象，输出数据
  - `error_message`: 字符串，错误信息
  - `started_at`: 日期时间，开始时间
  - `completed_at`: 日期时间，完成时间
  - `duration_ms`: 整数，持续时间(毫秒)

**状态码**:
- 201: 创建成功
- 404: 工作流不存在
- 400: 参数无效

**请求示例**:
```json
{
  "workflow_id": "uuid-string",
  "input_data": {
    "user_query": "你好，今天天气如何？"
  }
}
```

#### 实时流式执行

**端点**: `GET /api/executions/{execution_id}/stream`

**路径参数**:
- `execution_id`: 字符串，执行ID

**响应类型**: `text/event-stream`

**事件类型**:
- `node_start`: 节点开始执行
- `node_complete`: 节点执行完成
- `node_error`: 节点执行错误
- `execution_error`: 执行错误
- `execution_complete`: 执行完成

**事件数据示例**:
```javascript
// node_start 事件
event: node_start
data: {"node_id":"llm_1","node_type":"llm","log_id":"uuid","timestamp":"2024-01-01T00:00:00Z"}

// node_complete 事件
event: node_complete
data: {"node_id":"llm_1","node_type":"llm","output":{"response":"你好！"},"timestamp":"2024-01-01T00:00:00Z"}

// execution_complete 事件
event: execution_complete
data: {"output":{"audio_url":"/static/audio/uuid.mp3"},"audio_url":"/static/audio/uuid.mp3","duration_ms":1500}
```

**状态码**:
- 200: 流式响应
- 404: 无活动执行流

#### 获取执行记录

**端点**: `GET /api/executions/{execution_id}`

**路径参数**:
- `execution_id`: 字符串，执行ID

**状态码**:
- 200: 查询成功
- 404: 执行记录不存在

#### 获取执行日志

**端点**: `GET /api/executions/{execution_id}/logs`

**路径参数**:
- `execution_id`: 字符串，执行ID

**响应格式**: `NodeLogResponse[]` 数组

**NodeLogResponse 模型**:
- `id`: 字符串，日志ID
- `execution_id`: 字符串，执行ID
- `node_id`: 字符串，节点ID
- `node_type`: 字符串，节点类型
- `status`: 字符串，状态
- `input_data`: 对象，输入数据
- `output_data`: 对象，输出数据
- `error_message`: 字符串，错误信息
- `started_at`: 日期时间，开始时间
- `completed_at`: 日期时间，完成时间
- `sequence_order`: 整数，执行顺序

**状态码**:
- 200: 查询成功
- 404: 执行记录不存在

**章节来源**
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py#L19-L127)
- [backend/app/schemas/execution.py](file://backend/app/schemas/execution.py#L6-L39)
- [backend/app/models/execution.py](file://backend/app/models/execution.py#L8-L38)

### 健康检查API

**端点**: `GET /api/health`

**响应格式**:
```json
{
  "status": "ok",
  "app": "PaiAgent"
}
```

**状态码**: 200

**章节来源**
- [backend/app/main.py](file://backend/app/main.py#L39-L42)

## 依赖关系分析

### 外部依赖

系统使用以下主要依赖包：

```mermaid
graph TB
subgraph "核心框架"
A[FastAPI 0.115.0]
B[SQLAlchemy 2.0.35]
C[Pydantic 2.9.2]
end
subgraph "数据库相关"
D[aiosqlite 0.20.0]
E[asyncio]
end
subgraph "网络相关"
F[sse-starlette 2.1.3]
G[httpx 0.27.2]
end
subgraph "AI服务"
H[OpenAI 1.51.0]
I[Fish Audio TTS]
end
A --> B
A --> C
B --> D
A --> F
A --> G
A --> H
A --> I
```

**图表来源**
- [backend/requirements.txt](file://backend/requirements.txt#L1-L13)

### 内部组件依赖

```mermaid
graph LR
subgraph "路由层"
A[workflow.py]
B[execution.py]
end
subgraph "模式层"
C[workflow.py]
D[execution.py]
end
subgraph "模型层"
E[workflow.py]
F[execution.py]
end
subgraph "引擎层"
G[executor.py]
H[context.py]
end
subgraph "基础设施"
I[database.py]
J[config.py]
end
A --> C
A --> E
B --> D
B --> F
B --> G
G --> H
G --> F
E --> I
F --> I
I --> J
```

**图表来源**
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L1-L82)
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py#L1-L127)
- [backend/app/engine/executor.py](file://backend/app/engine/executor.py#L56-L200)

**章节来源**
- [backend/requirements.txt](file://backend/requirements.txt#L1-L13)

## 性能考虑

### 数据库优化

- 使用异步数据库连接池，支持高并发操作
- 实现连接复用，避免频繁建立连接
- 使用批量查询减少数据库往返次数

### 缓存策略

- 应用级设置缓存装饰器用于配置读取
- 工作流执行结果可通过外部存储缓存音频文件

### 并发处理

- 异步工作流执行器支持非阻塞操作
- SSE流式响应支持实时数据传输
- 事件队列机制处理并发执行任务

## 故障排除指南

### 常见错误及解决方案

**数据库连接问题**:
- 检查数据库URL配置
- 确认数据库文件权限
- 验证SQLite数据库文件存在性

**工作流执行失败**:
- 检查工作流节点配置
- 验证节点类型是否受支持
- 查看节点执行日志获取详细错误信息

**API访问被拒绝**:
- 检查CORS配置
- 验证跨域请求头设置
- 确认允许的源地址配置

**音频文件无法访问**:
- 检查音频存储路径配置
- 验证静态文件服务配置
- 确认音频文件权限

**章节来源**
- [backend/app/database.py](file://backend/app/database.py#L23-L26)
- [backend/app/config.py](file://backend/app/config.py#L19-L22)
- [backend/app/engine/executor.py](file://backend/app/engine/executor.py#L150-L170)

## 结论

PaiAgent后端API提供了完整的工作流管理解决方案，具有以下特点：

1. **RESTful设计**: 遵循HTTP标准，接口清晰易用
2. **实时流式输出**: 支持SSE实时传输执行状态
3. **异步处理**: 基于asyncio实现高性能并发
4. **模块化架构**: 清晰的分层设计便于维护和扩展
5. **完整文档**: 提供详细的API规范和使用示例

该系统适合构建复杂的AI应用工作流，支持从简单到复杂的各种应用场景。

## 附录

### 配置选项

**环境变量配置**:
- `APP_NAME`: 应用名称，默认"PaiAgent"
- `DEBUG`: 调试模式，默认True
- `HOST`: 主机地址，默认"0.0.0.0"
- `PORT`: 端口号，默认8000
- `DATABASE_URL`: 数据库连接字符串，默认SQLite
- `OPENAI_API_KEY`: OpenAI API密钥
- `OPENAI_BASE_URL`: OpenAI API基础URL
- `FISHAUDIO_API_KEY`: Fish Audio API密钥
- `FISHAUDIO_API_URL`: Fish Audio API URL
- `AUDIO_STORAGE_PATH`: 音频文件存储路径
- `AUDIO_BASE_URL`: 音频文件访问URL
- `CORS_ORIGINS`: 允许的跨域源

### API版本管理策略

当前版本采用语义化版本控制策略：
- 主版本号：重大API变更
- 次版本号：新增功能但保持向后兼容
- 修订号：bug修复和小功能更新

**向后兼容性考虑**:
- 新增字段时保持默认值
- 不删除现有端点
- 保持响应格式稳定性
- 提供迁移指南

**章节来源**
- [backend/.env.example](file://backend/.env.example#L1-L24)
- [backend/app/config.py](file://backend/app/config.py#L5-L29)