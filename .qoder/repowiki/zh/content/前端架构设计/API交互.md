# API交互

<cite>
**本文引用的文件**
- [frontend/src/api/client.ts](file://frontend/src/api/client.ts)
- [frontend/src/api/workflow.ts](file://frontend/src/api/workflow.ts)
- [frontend/src/api/execution.ts](file://frontend/src/api/execution.ts)
- [frontend/src/stores/executionStore.ts](file://frontend/src/stores/executionStore.ts)
- [frontend/src/stores/workflowStore.ts](file://frontend/src/stores/workflowStore.ts)
- [frontend/src/types/workflow.ts](file://frontend/src/types/workflow.ts)
- [frontend/vite.config.ts](file://frontend/vite.config.ts)
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py)
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py)
- [backend/app/schemas/workflow.py](file://backend/app/schemas/workflow.py)
- [backend/app/schemas/execution.py](file://backend/app/schemas/execution.py)
- [backend/app/models/workflow.py](file://backend/app/models/workflow.py)
- [backend/app/models/execution.py](file://backend/app/models/execution.py)
- [backend/.env.example](file://backend/.env.example)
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
本文件面向PaiAgent的API交互实现，聚焦前端HTTP客户端封装与后端REST接口设计，涵盖以下主题：
- 前端axios客户端配置与拦截器扩展点说明
- 工作流（workflow）API的CRUD交互与数据格式
- 执行（execution）API的启动、状态查询与日志获取
- 实时事件流（SSE）的连接管理、事件解析与状态同步
- API调用最佳实践：加载状态管理、错误重试、缓存策略
- 安全与性能优化建议

## 项目结构
前端通过Vite代理将/api前缀请求转发至后端服务，统一使用axios实例进行HTTP通信；后端采用FastAPI路由模块化组织，分别提供工作流与执行相关的接口。

```mermaid
graph TB
FE["前端应用<br/>Vite开发服务器"] --> Proxy["Vite代理<br/>/api -> http://localhost:8000"]
Proxy --> API["后端API<br/>FastAPI"]
API --> WF["工作流路由<br/>/api/workflows"]
API --> EXE["执行路由<br/>/api/executions"]
subgraph "前端"
AX["axios客户端<br/>client.ts"]
WAPI["工作流API<br/>workflow.ts"]
EAPI["执行API<br/>execution.ts"]
WStore["工作流状态<br/>workflowStore.ts"]
EStore["执行状态<br/>executionStore.ts"]
end
subgraph "后端"
RWF["工作流路由<br/>routers/workflow.py"]
REX["执行路由<br/>routers/execution.py"]
SWF["工作流Schema<br/>schemas/workflow.py"]
SEx["执行Schema<br/>schemas/execution.py"]
MWF["工作流模型<br/>models/workflow.py"]
MEx["执行模型<br/>models/execution.py"]
end
AX --> WAPI --> RWF
AX --> EAPI --> REX
WStore --> WAPI
EStore --> EAPI
RWF --> SWF
REX --> SEx
RWF --> MWF
REX --> MEx
```

图表来源
- [frontend/vite.config.ts](file://frontend/vite.config.ts#L6-L17)
- [frontend/src/api/client.ts](file://frontend/src/api/client.ts#L3-L7)
- [frontend/src/api/workflow.ts](file://frontend/src/api/workflow.ts#L1-L24)
- [frontend/src/api/execution.ts](file://frontend/src/api/execution.ts#L1-L21)
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L13-L81)
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py#L13-L126)
- [backend/app/schemas/workflow.py](file://backend/app/schemas/workflow.py#L6-L39)
- [backend/app/schemas/execution.py](file://backend/app/schemas/execution.py#L6-L38)
- [backend/app/models/workflow.py](file://backend/app/models/workflow.py#L8-L25)
- [backend/app/models/execution.py](file://backend/app/models/execution.py#L8-L37)

章节来源
- [frontend/vite.config.ts](file://frontend/vite.config.ts#L6-L17)
- [frontend/src/api/client.ts](file://frontend/src/api/client.ts#L3-L7)
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L13-L81)
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py#L13-L126)

## 核心组件
- HTTP客户端封装
  - 基于axios创建统一实例，设置基础URL、超时与默认JSON头，便于集中管理请求行为。
  - 可在该实例上扩展拦截器以实现认证、重试、日志等横切能力。
- 工作流API
  - 提供分页列表、详情查询、创建、更新、删除等REST操作，返回标准化的数据模型。
- 执行API
  - 启动执行、查询状态、获取节点日志、建立SSE事件流。
- 状态存储
  - 使用Zustand管理执行状态与节点日志，驱动UI渲染与SSE事件同步。
- 类型定义
  - 前端类型定义覆盖工作流、执行记录与节点日志，确保前后端数据契约一致。

章节来源
- [frontend/src/api/client.ts](file://frontend/src/api/client.ts#L3-L7)
- [frontend/src/api/workflow.ts](file://frontend/src/api/workflow.ts#L9-L24)
- [frontend/src/api/execution.ts](file://frontend/src/api/execution.ts#L4-L21)
- [frontend/src/stores/executionStore.ts](file://frontend/src/stores/executionStore.ts#L15-L111)
- [frontend/src/types/workflow.ts](file://frontend/src/types/workflow.ts#L27-L71)

## 架构总览
下图展示从浏览器到后端的完整调用链路，包括代理、HTTP请求、SSE事件流以及状态更新。

```mermaid
sequenceDiagram
participant Browser as "浏览器"
participant Vite as "Vite代理"
participant Axios as "axios客户端"
participant API as "后端API"
participant ExecSvc as "执行服务"
participant SSE as "SSE事件队列"
Browser->>Axios : "POST /api/executions/run"
Axios->>API : "POST /api/executions/run"
API->>ExecSvc : "创建执行记录并异步执行"
API-->>Axios : "返回执行记录"
Axios-->>Browser : "执行记录"
Browser->>Axios : "EventSource 连接 /api/executions/{id}/stream"
Axios->>API : "GET /api/executions/{id}/stream"
API->>SSE : "返回事件流"
loop "事件推送"
ExecSvc-->>SSE : "写入事件消息"
SSE-->>API : "出队事件"
API-->>Browser : "SSE事件(node_start/node_complete/execution_*等)"
end
```

图表来源
- [frontend/src/api/execution.ts](file://frontend/src/api/execution.ts#L5-L19)
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py#L19-L105)
- [frontend/src/stores/executionStore.ts](file://frontend/src/stores/executionStore.ts#L21-L103)

## 详细组件分析

### HTTP客户端封装与拦截器
- axios实例配置要点
  - 基础URL来自环境变量，支持运行时切换
  - 超时时间与JSON内容类型设置
- 拦截器扩展点
  - 请求拦截器：可注入认证令牌、请求ID、重试标记
  - 响应拦截器：统一错误处理、业务态校验、重试逻辑
- 错误处理机制
  - 统一捕获网络异常与HTTP错误码
  - 结合状态存储进行用户提示与回退

章节来源
- [frontend/src/api/client.ts](file://frontend/src/api/client.ts#L3-L7)
- [frontend/src/stores/executionStore.ts](file://frontend/src/stores/executionStore.ts#L98-L106)

### 工作流API交互模式
- 接口清单
  - 列表：GET /api/workflows?page&limit
  - 详情：GET /api/workflows/{id}
  - 创建：POST /api/workflows
  - 更新：PUT /api/workflows/{id}
  - 删除：DELETE /api/workflows/{id}
- 数据格式
  - 请求体与响应体遵循Pydantic模型，字段覆盖名称、描述、节点与边、视口、状态与时间戳
- 响应处理
  - 分页响应包含总数与条目列表
  - CRUD成功返回对应实体或删除成功消息

```mermaid
sequenceDiagram
participant UI as "编辑器UI"
participant Store as "workflowStore"
participant API as "workflowAPI"
participant Router as "工作流路由"
participant Model as "工作流模型"
UI->>Store : "保存工作流"
Store->>API : "create/update"
API->>Router : "POST/PUT /api/workflows"
Router->>Model : "持久化/更新"
Router-->>API : "WorkflowResponse"
API-->>Store : "返回实体"
Store-->>UI : "更新画布状态"
```

图表来源
- [frontend/src/stores/workflowStore.ts](file://frontend/src/stores/workflowStore.ts#L118-L126)
- [frontend/src/api/workflow.ts](file://frontend/src/api/workflow.ts#L10-L23)
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L16-L81)
- [backend/app/schemas/workflow.py](file://backend/app/schemas/workflow.py#L6-L39)
- [backend/app/models/workflow.py](file://backend/app/models/workflow.py#L8-L25)

章节来源
- [frontend/src/api/workflow.ts](file://frontend/src/api/workflow.ts#L9-L24)
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L16-L81)
- [backend/app/schemas/workflow.py](file://backend/app/schemas/workflow.py#L6-L39)
- [backend/app/models/workflow.py](file://backend/app/models/workflow.py#L8-L25)

### 执行API调用方式
- 启动执行
  - POST /api/executions/run，携带workflow_id与input_data
  - 返回执行记录，包含状态与时间戳
- 查询状态
  - GET /api/executions/{execution_id}
- 获取日志
  - GET /api/executions/{execution_id}/logs，按顺序返回节点执行日志
- 建立SSE事件流
  - GET /api/executions/{execution_id}/stream，持续推送节点与执行事件

```mermaid
sequenceDiagram
participant UI as "执行面板"
participant Store as "executionStore"
participant API as "executionAPI"
participant Router as "执行路由"
participant Queue as "事件队列"
UI->>Store : "开始执行"
Store->>API : "POST /api/executions/run"
API->>Router : "POST /api/executions/run"
Router->>Queue : "初始化事件队列"
Router-->>API : "ExecutionResponse"
API-->>Store : "执行记录"
Store->>API : "EventSource /api/executions/{id}/stream"
loop "事件流"
Router-->>Store : "node_start/node_complete/execution_*"
Store-->>UI : "更新节点日志与执行状态"
end
```

图表来源
- [frontend/src/api/execution.ts](file://frontend/src/api/execution.ts#L5-L19)
- [frontend/src/stores/executionStore.ts](file://frontend/src/stores/executionStore.ts#L21-L103)
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py#L19-L105)

章节来源
- [frontend/src/api/execution.ts](file://frontend/src/api/execution.ts#L4-L21)
- [frontend/src/stores/executionStore.ts](file://frontend/src/stores/executionStore.ts#L15-L111)
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py#L19-L126)

### 实时事件流处理（SSE）
- 连接管理
  - 基于EventSource建立长连接，自动处理重连与关闭
  - 在执行完成或错误时主动关闭连接
- 事件解析
  - 解析SSE事件类型与数据负载，映射到节点日志与执行状态
- 状态同步
  - 将事件流中的节点状态变更反映到UI，实现可视化进度与结果展示

```mermaid
flowchart TD
Start(["开始执行"]) --> Run["POST /api/executions/run"]
Run --> GetExec["获取执行记录"]
GetExec --> Connect["建立SSE连接"]
Connect --> Listen{"接收事件"}
Listen --> |node_start| AddLog["新增节点日志<br/>状态=running"]
Listen --> |node_complete| UpdateLog["更新节点日志<br/>状态=success"]
Listen --> |node_error| FailLog["更新节点日志<br/>状态=failed"]
Listen --> |execution_complete| Finish["执行完成<br/>关闭连接"]
Listen --> |execution_error| Abort["执行失败<br/>关闭连接"]
AddLog --> Listen
UpdateLog --> Listen
FailLog --> Listen
Finish --> End(["结束"])
Abort --> End
```

图表来源
- [frontend/src/stores/executionStore.ts](file://frontend/src/stores/executionStore.ts#L31-L96)
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py#L82-L105)

章节来源
- [frontend/src/stores/executionStore.ts](file://frontend/src/stores/executionStore.ts#L31-L96)
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py#L82-L105)

### 数据模型与类型定义
- 工作流模型
  - 字段：标识、名称、描述、节点数组、边数组、视口、状态、时间戳
- 执行记录模型
  - 字段：执行ID、工作流ID、状态、输入输出、错误信息、时间戳与耗时
- 节点日志模型
  - 字段：日志ID、执行ID、节点ID与类型、状态、输入输出、错误信息、时间戳与序号

章节来源
- [frontend/src/types/workflow.ts](file://frontend/src/types/workflow.ts#L27-L71)
- [backend/app/models/workflow.py](file://backend/app/models/workflow.py#L8-L25)
- [backend/app/models/execution.py](file://backend/app/models/execution.py#L8-L37)

## 依赖关系分析
- 前端依赖
  - axios用于HTTP请求
  - @xyflow/react用于流程画布
  - zustand用于状态管理
- 后端依赖
  - FastAPI提供路由与响应模型
  - SQLAlchemy ORM映射数据库表
  - 异步会话与队列支持SSE事件推送

```mermaid
graph LR
AX["axios"] --> API["executionAPI/workflowAPI"]
XY["@xyflow/react"] --> WStore["workflowStore"]
ZU["zustand"] --> EStore["executionStore"]
API --> RWF["workflow路由"]
API --> REX["execution路由"]
RWF --> SWF["workflow Schema"]
REX --> SEx["execution Schema"]
RWF --> MWF["workflow 模型"]
REX --> MEx["execution 模型"]
```

图表来源
- [frontend/src/api/execution.ts](file://frontend/src/api/execution.ts#L1-L2)
- [frontend/src/api/workflow.ts](file://frontend/src/api/workflow.ts#L1-L2)
- [frontend/src/stores/workflowStore.ts](file://frontend/src/stores/workflowStore.ts#L1-L12)
- [frontend/src/stores/executionStore.ts](file://frontend/src/stores/executionStore.ts#L1-L3)
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L1-L11)
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py#L1-L11)
- [backend/app/schemas/workflow.py](file://backend/app/schemas/workflow.py#L1-L4)
- [backend/app/schemas/execution.py](file://backend/app/schemas/execution.py#L1-L4)
- [backend/app/models/workflow.py](file://backend/app/models/workflow.py#L1-L5)
- [backend/app/models/execution.py](file://backend/app/models/execution.py#L1-L5)

章节来源
- [frontend/src/api/execution.ts](file://frontend/src/api/execution.ts#L1-L2)
- [frontend/src/api/workflow.ts](file://frontend/src/api/workflow.ts#L1-L2)
- [frontend/src/stores/workflowStore.ts](file://frontend/src/stores/workflowStore.ts#L1-L12)
- [frontend/src/stores/executionStore.ts](file://frontend/src/stores/executionStore.ts#L1-L3)
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L1-L11)
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py#L1-L11)

## 性能考量
- 请求与SSE
  - 合理设置axios超时，避免长时间阻塞
  - SSE连接在完成后及时关闭，释放资源
- 数据传输
  - 分页获取工作流列表，控制单次响应大小
  - 执行日志按序返回，避免一次性拉取过多数据
- 缓存策略
  - 对只读数据（如工作流详情）可采用本地缓存，结合脏标记判断是否需要刷新
- 并发与异步
  - 后端使用异步会话与队列，避免阻塞事件循环
- 前端渲染
  - 使用不可变更新与最小化重渲染，减少UI抖动

## 故障排查指南
- 常见问题定位
  - 网络错误：检查Vite代理配置与后端服务可达性
  - 认证失败：确认请求拦截器中令牌注入逻辑
  - 资源不存在：404错误通常由ID不正确或资源被删除引起
  - SSE断开：检查后端事件队列是否存在与连接头设置
- 日志与追踪
  - 在请求拦截器中打印请求与响应摘要
  - 在SSE事件监听中记录事件类型与数据
- 回退与重试
  - 对临时性错误（如网络波动）启用指数退避重试
  - 对幂等操作（GET/PUT/DELETE）允许自动重试

章节来源
- [frontend/src/stores/executionStore.ts](file://frontend/src/stores/executionStore.ts#L98-L106)
- [frontend/vite.config.ts](file://frontend/vite.config.ts#L8-L16)
- [backend/app/routers/execution.py](file://backend/app/routers/execution.py#L82-L105)

## 结论
本文档梳理了PaiAgent的API交互实现，从前端axios封装、工作流与执行API、SSE事件流到状态管理与最佳实践进行了系统性说明。通过清晰的职责划分与数据契约，系统实现了从编辑到执行再到可视化的完整闭环。后续可在拦截器扩展、缓存策略与并发优化方面进一步增强稳定性与性能。

## 附录
- 环境变量与CORS
  - 后端示例环境文件包含调试、数据库、第三方服务与CORS配置
- 开发与部署
  - 前端通过Vite代理访问后端，默认目标地址与跨域配置需与实际环境一致

章节来源
- [backend/.env.example](file://backend/.env.example#L1-L24)
- [frontend/vite.config.ts](file://frontend/vite.config.ts#L6-L17)