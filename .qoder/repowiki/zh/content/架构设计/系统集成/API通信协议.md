# API通信协议

<cite>
**本文引用的文件**
- [backend/app/main.py](file://backend/app/main.py)
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py)
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py)
- [backend/app/schemas/workflow.py](file://backend/app/schemas/workflow.py)
- [backend/app/schemas/execution.py](file://backend/app/schemas/execution.py)
- [backend/app/models/workflow.py](file://backend/app/models/workflow.py)
- [backend/app/models/execution.py](file://backend/app/models/execution.py)
- [backend/app/config.py](file://backend/app/config.py)
- [backend/app/database.py](file://backend/app/database.py)
- [frontend/src/api/client.ts](file://frontend/src/api/client.ts)
- [frontend/src/api/workflow.ts](file://frontend/src/api/workflow.ts)
- [frontend/src/api/execution.ts](file://frontend/src/api/execution.ts)
- [frontend/src/types/workflow.ts](file://frontend/src/types/workflow.ts)
- [frontend/vite.config.ts](file://frontend/vite.config.ts)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能考量](#性能考量)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录](#附录)

## 简介
本文件系统化梳理 PaiAgent 的 API 通信协议，覆盖 RESTful 设计原则、HTTP 方法与 URL 规范、状态码标准、请求/响应数据格式（含 JSON Schema 定义与字段校验）、前端 Axios 客户端配置与错误处理、认证与授权机制现状说明、完整端点清单与交互流程，并提供请求/响应示例与错误处理案例。

## 项目结构
后端基于 FastAPI 构建，采用模块化组织：路由层（routers）负责 HTTP 接口定义，模型层（models）定义数据库表结构，模式层（schemas）定义 Pydantic 数据模型用于序列化与校验，配置与数据库模块提供运行时设置与连接管理。前端使用 Vite + React + Axios，通过代理访问后端 API。

```mermaid
graph TB
subgraph "后端"
MAIN["main.py<br/>应用入口/中间件/CORS/静态资源/路由挂载"]
CONF["config.py<br/>运行配置"]
DB["database.py<br/>异步引擎/会话/初始化"]
WF_R["routers/workflow.py<br/>工作流路由"]
EX_R["routers/execution.py<br/>执行路由"]
WF_M["models/workflow.py<br/>工作流模型"]
EX_M["models/execution.py<br/>执行记录/节点日志模型"]
WF_S["schemas/workflow.py<br/>工作流请求/响应/列表"]
EX_S["schemas/execution.py<br/>执行请求/响应/节点日志"]
end
subgraph "前端"
AX["api/client.ts<br/>Axios 客户端"]
WAPI["api/workflow.ts<br/>工作流API封装"]
EAPI["api/execution.ts<br/>执行API封装"]
TYPES["types/workflow.ts<br/>类型定义"]
VCFG["vite.config.ts<br/>开发代理"]
end
MAIN --> WF_R
MAIN --> EX_R
MAIN --> CONF
MAIN --> DB
WF_R --> WF_M
WF_R --> WF_S
EX_R --> EX_M
EX_R --> EX_S
AX --> VCFG
WAPI --> AX
EAPI --> AX
WAPI --> TYPES
EAPI --> TYPES
```

图表来源
- [backend/app/main.py](file://backend/app/main.py#L1-L42)
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L1-L82)
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py#L1-L127)
- [backend/app/schemas/workflow.py](file://backend/app/schemas/workflow.py#L1-L40)
- [backend/app/schemas/execution.py](file://backend/app/schemas/execution.py#L1-L39)
- [backend/app/models/workflow.py](file://backend/app/models/workflow.py#L1-L26)
- [backend/app/models/execution.py](file://backend/app/models/execution.py#L1-L38)
- [backend/app/config.py](file://backend/app/config.py#L1-L30)
- [backend/app/database.py](file://backend/app/database.py#L1-L26)
- [frontend/src/api/client.ts](file://frontend/src/api/client.ts#L1-L10)
- [frontend/src/api/workflow.ts](file://frontend/src/api/workflow.ts#L1-L25)
- [frontend/src/api/execution.ts](file://frontend/src/api/execution.ts#L1-L22)
- [frontend/src/types/workflow.ts](file://frontend/src/types/workflow.ts#L1-L77)
- [frontend/vite.config.ts](file://frontend/vite.config.ts#L1-L19)

章节来源
- [backend/app/main.py](file://backend/app/main.py#L1-L42)
- [frontend/vite.config.ts](file://frontend/vite.config.ts#L1-L19)

## 核心组件
- 应用入口与中间件
  - CORS 允许跨域访问，支持通配符方法与头。
  - 静态资源挂载，提供音频文件服务。
  - 路由注册：工作流与执行两个子路由。
  - 健康检查端点返回应用状态。
- 数据库与配置
  - 异步 SQLAlchemy 引擎与会话工厂。
  - 运行配置项：数据库地址、OpenAI/FishAudio 凭据、音频存储与基础 URL、CORS 源等。
- 路由与模式
  - 工作流路由：创建、分页列表、查询单个、更新、删除。
  - 执行路由：触发执行、SSE 流式事件、查询执行、查询节点日志。
  - Pydantic 模型作为请求/响应的 JSON Schema 与校验依据。

章节来源
- [backend/app/main.py](file://backend/app/main.py#L1-L42)
- [backend/app/config.py](file://backend/app/config.py#L1-L30)
- [backend/app/database.py](file://backend/app/database.py#L1-L26)
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L1-L82)
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py#L1-L127)
- [backend/app/schemas/workflow.py](file://backend/app/schemas/workflow.py#L1-L40)
- [backend/app/schemas/execution.py](file://backend/app/schemas/execution.py#L1-L39)

## 架构总览
下图展示从浏览器到后端 API 的整体调用链，以及 SSE 实时事件推送机制。

```mermaid
sequenceDiagram
participant FE as "前端应用"
participant AX as "Axios 客户端"
participant API as "FastAPI 路由"
participant DB as "数据库"
participant EXEC as "工作流执行器"
FE->>AX : "POST /api/executions/run"
AX->>API : "请求体包含 workflow_id 与 input_data"
API->>DB : "查询工作流是否存在"
DB-->>API : "返回工作流或空"
API->>DB : "创建执行记录(状态 pending)"
API->>EXEC : "后台任务启动执行"
API-->>FE : "返回执行记录(含 id)"
FE->>API : "GET /api/executions/{id}/stream"
API-->>FE : "SSE 流推送事件(节点开始/完成/错误等)"
FE->>API : "GET /api/executions/{id}"
API->>DB : "查询执行记录"
DB-->>API : "返回执行记录"
API-->>FE : "返回执行结果"
FE->>API : "GET /api/executions/{id}/logs"
API->>DB : "查询节点执行日志"
DB-->>API : "返回日志列表"
API-->>FE : "返回日志"
```

图表来源
- [frontend/src/api/execution.ts](file://frontend/src/api/execution.ts#L1-L22)
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py#L1-L127)
- [backend/app/models/execution.py](file://backend/app/models/execution.py#L1-L38)
- [backend/app/models/workflow.py](file://backend/app/models/workflow.py#L1-L26)

## 详细组件分析

### RESTful 设计原则与端点规范
- HTTP 方法使用
  - 创建：POST
  - 列表：GET
  - 查询单个：GET
  - 更新：PUT
  - 删除：DELETE
  - 流式事件：GET（SSE）
- URL 路径规范
  - 工作流：/api/workflows
  - 执行：/api/executions
  - 执行详情：/api/executions/{execution_id}
  - 执行日志：/api/executions/{execution_id}/logs
  - 执行流：/api/executions/{execution_id}/stream
  - 健康检查：/api/health
- 状态码标准
  - 成功：200 OK；创建：201 Created；无内容：204 No Content
  - 参数错误/校验失败：422 Unprocessable Entity（Pydantic 校验失败时由框架返回）
  - 未找到：404 Not Found
  - 服务器内部错误：500 Internal Server Error
  - 业务错误：可结合 HTTP 状态码与响应体 detail 字段表达

章节来源
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L1-L82)
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py#L1-L127)
- [backend/app/main.py](file://backend/app/main.py#L39-L41)

### 请求/响应数据格式与 JSON Schema
- 工作流相关
  - 创建请求：WorkflowCreate
    - 字段：name（字符串）、description（可选字符串）、nodes（数组字典）、edges（数组字典）、viewport（可选字典）
  - 更新请求：WorkflowUpdate
    - 字段：name/description/nodes/edges/viewport/status（均可选）
  - 单个响应：WorkflowResponse
    - 字段：id/name/description/nodes/edges/viewport/status/created_at/updated_at
  - 列表响应：WorkflowListResponse
    - 字段：items（WorkflowResponse 数组）、total（整数）
- 执行相关
  - 触发执行请求：ExecutionRunRequest
    - 字段：workflow_id（字符串）、input_data（字典，默认空）
  - 执行响应：ExecutionResponse
    - 字段：id/workflow_id/status/input_data/output_data/error_message/started_at/completed_at/duration_ms
  - 节点日志响应：NodeLogResponse
    - 字段：id/execution_id/node_id/node_type/status/input_data/output_data/error_message/started_at/completed_at/sequence_order
- 类型约束与转换
  - Pydantic 自动进行字段类型校验与默认值处理
  - 时间字段统一为 ISO8601 字符串（由 Pydantic datetime 序列化产生）

章节来源
- [backend/app/schemas/workflow.py](file://backend/app/schemas/workflow.py#L1-L40)
- [backend/app/schemas/execution.py](file://backend/app/schemas/execution.py#L1-L39)

### 数据模型与持久化
- 工作流模型（JSON 字段存储节点/边/视口）
  - 主键：uuid 字符串
  - 状态：draft/pending/running/success/failed（默认 draft）
  - 时间戳：created_at/updated_at（UTC）
- 执行记录与节点日志模型（JSON 字段存储输入输出）
  - 执行记录：关联工作流，状态与时间戳字段
  - 节点日志：按 sequence_order 排序，记录节点执行过程

```mermaid
erDiagram
WORKFLOWS {
string id PK
string name
text description
json nodes
json edges
json viewport
string status
timestamp created_at
timestamp updated_at
}
EXECUTION_RECORDS {
string id PK
string workflow_id FK
string status
json input_data
json output_data
text error_message
timestamp started_at
timestamp completed_at
int duration_ms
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
timestamp started_at
timestamp completed_at
int sequence_order
}
WORKFLOWS ||--o{ EXECUTION_RECORDS : "拥有"
EXECUTION_RECORDS ||--o{ NODE_EXECUTION_LOGS : "拥有"
```

图表来源
- [backend/app/models/workflow.py](file://backend/app/models/workflow.py#L1-L26)
- [backend/app/models/execution.py](file://backend/app/models/execution.py#L1-L38)

章节来源
- [backend/app/models/workflow.py](file://backend/app/models/workflow.py#L1-L26)
- [backend/app/models/execution.py](file://backend/app/models/execution.py#L1-L38)

### API 客户端实现（Axios）
- 基础配置
  - baseURL：优先读取环境变量 VITE_API_BASE_URL，否则回退至 http://localhost:8000
  - 超时：30 秒
  - 默认 Content-Type：application/json
- 前端路由代理
  - 开发环境下，Vite 将 /api 与 /static 代理到后端服务，避免跨域问题
- 工作流 API 封装
  - 支持分页参数 page/limit
  - 支持 GET/POST/PUT/DELETE
- 执行 API 封装
  - 触发执行：POST /api/executions/run
  - 获取执行状态：GET /api/executions/{id}
  - 获取节点日志：GET /api/executions/{id}/logs
  - 创建 SSE：EventSource 指向 /api/executions/{id}/stream

```mermaid
sequenceDiagram
participant FE as "前端组件"
participant AX as "Axios 客户端"
participant API as "后端路由"
participant DB as "数据库"
FE->>AX : "GET /api/workflows?page=1&limit=20"
AX->>API : "携带查询参数"
API->>DB : "分页查询工作流"
DB-->>API : "返回 items 与 total"
API-->>AX : "返回 WorkflowListResponse"
AX-->>FE : "渲染列表"
```

图表来源
- [frontend/src/api/workflow.ts](file://frontend/src/api/workflow.ts#L1-L25)
- [frontend/src/api/client.ts](file://frontend/src/api/client.ts#L1-L10)
- [frontend/vite.config.ts](file://frontend/vite.config.ts#L1-L19)
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L31-L42)

章节来源
- [frontend/src/api/client.ts](file://frontend/src/api/client.ts#L1-L10)
- [frontend/src/api/workflow.ts](file://frontend/src/api/workflow.ts#L1-L25)
- [frontend/src/api/execution.ts](file://frontend/src/api/execution.ts#L1-L22)
- [frontend/vite.config.ts](file://frontend/vite.config.ts#L1-L19)

### 认证与授权机制
- 当前实现
  - 后端未实现鉴权中间件或认证逻辑
  - 未对 API 密钥进行校验
- 建议
  - 在路由层增加鉴权依赖（如 API Key 校验）
  - 对敏感操作（如删除工作流、修改状态）实施最小权限原则
  - 结合 CORS 与安全头强化前端访问控制

章节来源
- [backend/app/main.py](file://backend/app/main.py#L1-L42)
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L1-L82)
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py#L1-L127)

### 端点清单与交互流程

- 健康检查
  - 方法：GET
  - 路径：/api/health
  - 响应：包含状态与应用名的对象
- 工作流管理
  - 创建：POST /api/workflows
  - 分页列表：GET /api/workflows?page=&limit=
  - 查询单个：GET /api/workflows/{workflow_id}
  - 更新：PUT /api/workflows/{workflow_id}
  - 删除：DELETE /api/workflows/{workflow_id}
- 执行管理
  - 触发执行：POST /api/executions/run
  - 查询执行：GET /api/executions/{execution_id}
  - 获取日志：GET /api/executions/{execution_id}/logs
  - SSE 流：GET /api/executions/{execution_id}/stream

```mermaid
flowchart TD
Start(["开始"]) --> Run["POST /api/executions/run"]
Run --> CheckWF{"工作流存在？"}
CheckWF --> |否| Err404["返回 404"]
CheckWF --> |是| CreateExec["创建执行记录(状态 pending)"]
CreateExec --> Spawn["后台任务执行工作流"]
Spawn --> Stream["SSE 推送事件"]
Stream --> Done["结束/错误"]
Done --> Status["GET /api/executions/{id}"]
Done --> Logs["GET /api/executions/{id}/logs"]
```

图表来源
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py#L19-L127)

章节来源
- [backend/app/main.py](file://backend/app/main.py#L39-L41)
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L1-L82)
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py#L1-L127)

### 请求/响应示例与错误处理
- 示例（以路径代替具体代码）
  - 创建工作流
    - 请求：POST /api/workflows
    - 请求体参考：[WorkflowCreate](file://backend/app/schemas/workflow.py#L6-L11)
    - 响应：200 + [WorkflowResponse](file://backend/app/schemas/workflow.py#L23-L34)
  - 分页列出工作流
    - 请求：GET /api/workflows?page=1&limit=20
    - 响应：200 + [WorkflowListResponse](file://backend/app/schemas/workflow.py#L37-L40)
  - 触发执行
    - 请求：POST /api/executions/run
    - 请求体参考：[ExecutionRunRequest](file://backend/app/schemas/execution.py#L6-L8)
    - 响应：200 + [ExecutionResponse](file://backend/app/schemas/execution.py#L11-L22)
  - 获取执行日志
    - 请求：GET /api/executions/{execution_id}/logs
    - 响应：200 + [NodeLogResponse](file://backend/app/schemas/execution.py#L25-L38) 数组
- 错误处理
  - 404：工作流不存在、执行不存在、无活动流
  - 422：请求体字段类型不匹配或缺失（由 Pydantic 校验抛出）
  - 500：执行异常（SSE 中会推送 execution_error 事件）

章节来源
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L16-L81)
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py#L19-L127)
- [backend/app/schemas/workflow.py](file://backend/app/schemas/workflow.py#L6-L40)
- [backend/app/schemas/execution.py](file://backend/app/schemas/execution.py#L6-L39)

## 依赖关系分析
- 组件耦合
  - 路由依赖数据库会话与模型，通过依赖注入获取
  - 执行路由依赖工作流模型与执行记录/日志模型
  - 前端 API 封装依赖 Axios 客户端与类型定义
- 外部依赖
  - FastAPI 提供路由与自动 OpenAPI 文档
  - SQLAlchemy（异步）提供 ORM 与连接管理
  - Pydantic 提供请求/响应校验与序列化
  - Axios 提供 HTTP 客户端能力
  - Vite 代理开发环境下的跨域问题

```mermaid
graph LR
WF_R["工作流路由"] --> WF_S["工作流模式"]
WF_R --> WF_M["工作流模型"]
EX_R["执行路由"] --> EX_S["执行模式"]
EX_R --> EX_M["执行/日志模型"]
EX_R --> WF_M
FE_W["前端工作流API"] --> AX["Axios 客户端"]
FE_E["前端执行API"] --> AX
AX --> VITE["Vite 代理"]
```

图表来源
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L1-L82)
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py#L1-L127)
- [backend/app/schemas/workflow.py](file://backend/app/schemas/workflow.py#L1-L40)
- [backend/app/schemas/execution.py](file://backend/app/schemas/execution.py#L1-L39)
- [backend/app/models/workflow.py](file://backend/app/models/workflow.py#L1-L26)
- [backend/app/models/execution.py](file://backend/app/models/execution.py#L1-L38)
- [frontend/src/api/workflow.ts](file://frontend/src/api/workflow.ts#L1-L25)
- [frontend/src/api/execution.ts](file://frontend/src/api/execution.ts#L1-L22)
- [frontend/src/api/client.ts](file://frontend/src/api/client.ts#L1-L10)
- [frontend/vite.config.ts](file://frontend/vite.config.ts#L1-L19)

章节来源
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L1-L82)
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py#L1-L127)
- [frontend/src/api/workflow.ts](file://frontend/src/api/workflow.ts#L1-L25)
- [frontend/src/api/execution.ts](file://frontend/src/api/execution.ts#L1-L22)
- [frontend/src/api/client.ts](file://frontend/src/api/client.ts#L1-L10)
- [frontend/vite.config.ts](file://frontend/vite.config.ts#L1-L19)

## 性能考量
- 数据库
  - 使用异步引擎与会话，减少阻塞
  - 分页查询工作流，避免一次性加载过多数据
- 执行
  - 后台任务执行工作流，避免阻塞请求线程
  - SSE 流式推送事件，实时反馈执行进度
- 前端
  - 合理设置超时与重试策略
  - 使用 EventSource 管理 SSE 连接生命周期

## 故障排查指南
- 常见问题
  - 404：确认 workflow_id 或 execution_id 是否正确；确认执行是否处于活跃流中
  - 422：检查请求体字段类型与必填项是否满足 Pydantic 模式
  - 500：查看后端日志，关注执行异常；SSE 中会收到 execution_error 事件
- 建议步骤
  - 后端：开启调试模式，查看 SQL 日志与异常堆栈
  - 前端：检查 Vite 代理配置与 baseURL 设置；确认 EventSource 连接状态

章节来源
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py#L82-L105)
- [backend/app/config.py](file://backend/app/config.py#L7-L8)

## 结论
本项目已实现清晰的 RESTful API 层，涵盖工作流与执行两大领域，并通过 Pydantic 提供强类型校验与自动序列化。前端通过 Axios 与 Vite 代理实现稳定的数据交互。当前未内置鉴权机制，建议在路由层增加 API Key 校验与最小权限控制，以提升安全性。

## 附录
- 环境变量与配置
  - 数据库 URL、OpenAI/FishAudio 凭据、音频存储路径与基础 URL、CORS 源等
- 类型定义
  - 前端 TypeScript 类型与节点枚举，确保前后端字段一致性

章节来源
- [backend/app/config.py](file://backend/app/config.py#L1-L30)
- [frontend/src/types/workflow.ts](file://frontend/src/types/workflow.ts#L1-L77)