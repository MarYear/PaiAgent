# 工作流API

<cite>
**本文引用的文件**
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py)
- [backend/app/schemas/workflow.py](file://backend/app/schemas/workflow.py)
- [backend/app/models/workflow.py](file://backend/app/models/workflow.py)
- [backend/app/database.py](file://backend/app/database.py)
- [backend/app/main.py](file://backend/app/main.py)
- [backend/app/config.py](file://backend/app/config.py)
- [frontend/src/api/workflow.ts](file://frontend/src/api/workflow.ts)
- [frontend/src/types/workflow.ts](file://frontend/src/types/workflow.ts)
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
本文件为 PaiAgent 工作流管理API的详细RESTful接口文档，覆盖以下端点：
- 创建工作流：POST /api/workflows
- 获取工作流列表：GET /api/workflows
- 获取单个工作流：GET /api/workflows/{workflow_id}
- 更新工作流：PUT /api/workflows/{workflow_id}
- 删除工作流：DELETE /api/workflows/{workflow_id}

文档包含：
- 每个端点的请求参数与请求体说明
- 响应数据结构定义
- 数据模型 WorkFlowCreate、WorkflowUpdate、WorkflowResponse 的字段说明
- 实际请求/响应示例（以路径和字段说明代替具体JSON）
- 错误处理机制与状态码说明
- 分页查询实现原理与性能考虑

## 项目结构
后端采用FastAPI + SQLAlchemy异步ORM + SQLite数据库，路由集中于工作流模块，数据模型与Pydantic模式在独立文件中定义，前端通过HTTP客户端封装调用。

```mermaid
graph TB
subgraph "后端"
A["main.py<br/>应用入口与路由注册"]
B["routers/workflow.py<br/>工作流路由"]
C["schemas/workflow.py<br/>Pydantic模式"]
D["models/workflow.py<br/>SQLAlchemy模型"]
E["database.py<br/>异步数据库引擎与会话"]
F["config.py<br/>应用配置"]
end
subgraph "前端"
G["api/workflow.ts<br/>工作流API客户端"]
H["types/workflow.ts<br/>类型定义"]
end
A --> B
A --> E
B --> C
B --> D
B --> E
G --> A
H --> G
```

图表来源
- [backend/app/main.py](file://backend/app/main.py#L1-L42)
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L1-L82)
- [backend/app/schemas/workflow.py](file://backend/app/schemas/workflow.py#L1-L40)
- [backend/app/models/workflow.py](file://backend/app/models/workflow.py#L1-L26)
- [backend/app/database.py](file://backend/app/database.py#L1-L26)
- [backend/app/config.py](file://backend/app/config.py#L1-L30)
- [frontend/src/api/workflow.ts](file://frontend/src/api/workflow.ts#L1-L25)
- [frontend/src/types/workflow.ts](file://frontend/src/types/workflow.ts#L1-L77)

章节来源
- [backend/app/main.py](file://backend/app/main.py#L1-L42)
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L1-L82)
- [backend/app/schemas/workflow.py](file://backend/app/schemas/workflow.py#L1-L40)
- [backend/app/models/workflow.py](file://backend/app/models/workflow.py#L1-L26)
- [backend/app/database.py](file://backend/app/database.py#L1-L26)
- [backend/app/config.py](file://backend/app/config.py#L1-L30)
- [frontend/src/api/workflow.ts](file://frontend/src/api/workflow.ts#L1-L25)
- [frontend/src/types/workflow.ts](file://frontend/src/types/workflow.ts#L1-L77)

## 核心组件
- 路由器：集中定义工作流相关端点，使用异步数据库会话依赖注入
- 模式层：Pydantic模型定义请求体与响应结构
- 模型层：SQLAlchemy ORM映射到SQLite表
- 数据库层：异步引擎与会话管理
- 应用入口：注册路由、CORS中间件、静态资源挂载

章节来源
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L1-L82)
- [backend/app/schemas/workflow.py](file://backend/app/schemas/workflow.py#L1-L40)
- [backend/app/models/workflow.py](file://backend/app/models/workflow.py#L1-L26)
- [backend/app/database.py](file://backend/app/database.py#L1-L26)
- [backend/app/main.py](file://backend/app/main.py#L1-L42)

## 架构总览
工作流API遵循REST风格，使用FastAPI自动序列化/反序列化，结合SQLAlchemy异步查询与分页逻辑。

```mermaid
sequenceDiagram
participant FE as "前端"
participant API as "FastAPI应用"
participant Router as "工作流路由"
participant DB as "异步数据库"
participant Model as "Workflow模型"
FE->>API : "HTTP 请求"
API->>Router : "路由分发"
Router->>DB : "执行查询/写入"
DB-->>Router : "返回结果"
Router-->>FE : "JSON 响应"
```

图表来源
- [backend/app/main.py](file://backend/app/main.py#L35-L36)
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L1-L82)
- [backend/app/database.py](file://backend/app/database.py#L15-L20)

## 详细组件分析

### 数据模型与字段说明

#### WorkFlowCreate（创建请求体）
- 字段
  - name: 字符串，必填
  - description: 字符串，可选
  - nodes: 对象数组，可选，默认空数组
  - edges: 对象数组，可选，默认空数组
  - viewport: 对象，可选，包含x/y/zoom键

章节来源
- [backend/app/schemas/workflow.py](file://backend/app/schemas/workflow.py#L6-L11)

#### WorkflowUpdate（更新请求体）
- 字段
  - name: 字符串，可选
  - description: 字符串，可选
  - nodes: 对象数组，可选
  - edges: 对象数组，可选
  - viewport: 对象，可选
  - status: 字符串，可选

章节来源
- [backend/app/schemas/workflow.py](file://backend/app/schemas/workflow.py#L14-L21)

#### WorkflowResponse（单个工作流响应）
- 字段
  - id: 字符串，唯一标识
  - name: 字符串
  - description: 字符串，可选
  - nodes: 对象数组
  - edges: 对象数组
  - viewport: 对象，可选
  - status: 字符串
  - created_at: 时间戳
  - updated_at: 时间戳

章节来源
- [backend/app/schemas/workflow.py](file://backend/app/schemas/workflow.py#L23-L34)
- [backend/app/models/workflow.py](file://backend/app/models/workflow.py#L8-L26)

#### WorkflowListResponse（列表响应）
- 字段
  - items: WorkflowResponse数组
  - total: 整数，总数

章节来源
- [backend/app/schemas/workflow.py](file://backend/app/schemas/workflow.py#L37-L40)

### 端点定义与行为

#### 创建工作流
- 方法与路径：POST /api/workflows
- 请求体：WorkFlowCreate
- 成功响应：WorkflowResponse
- 行为说明
  - 使用请求体字段初始化Workflow实体
  - 写入数据库并刷新对象
  - 返回新创建的工作流

请求示例（字段说明）
- name: "示例工作流名称"
- description: "工作流描述（可选）"
- nodes: [{"id": "...", "type": "...", "position": {...}, "data": {...}}, ...]
- edges: [{"id": "...", "source": "...", "target": "..."}, ...]
- viewport: {"x": 0, "y": 0, "zoom": 1}

响应示例（字段说明）
- id: "生成的UUID字符串"
- name: "示例工作流名称"
- description: "工作流描述（可选）"
- nodes: 数组，节点定义
- edges: 数组，边定义
- viewport: 视口信息（可选）
- status: "draft"
- created_at: ISO时间戳
- updated_at: ISO时间戳

章节来源
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L16-L28)
- [backend/app/schemas/workflow.py](file://backend/app/schemas/workflow.py#L6-L11)
- [backend/app/models/workflow.py](file://backend/app/models/workflow.py#L8-L26)

#### 获取工作流列表
- 方法与路径：GET /api/workflows
- 查询参数
  - page: 整数，页码，缺省1
  - limit: 整数，每页数量，缺省20
- 成功响应：WorkflowListResponse
- 行为说明
  - 计算偏移量 offset = (page - 1) * limit
  - 先查询总数，再按更新时间倒序分页查询
  - 返回items与total

分页实现流程图

```mermaid
flowchart TD
Start(["进入列表接口"]) --> CalcOffset["计算偏移量 offset=(page-1)*limit"]
CalcOffset --> CountTotal["查询总数 count(Workflow.id)"]
CountTotal --> QueryPage["按 updated_at 降序分页查询"]
QueryPage --> BuildResp["构建 WorkflowListResponse"]
BuildResp --> End(["返回响应"])
```

图表来源
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L31-L42)

请求示例（字段说明）
- page: 1
- limit: 20

响应示例（字段说明）
- items: WorkflowResponse数组
- total: 整数，总条数

章节来源
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L31-L42)
- [backend/app/schemas/workflow.py](file://backend/app/schemas/workflow.py#L37-L40)

#### 获取单个工作流
- 方法与路径：GET /api/workflows/{workflow_id}
- 路径参数
  - workflow_id: 字符串，工作流ID
- 成功响应：WorkflowResponse
- 错误处理
  - 未找到时返回404

请求示例（字段说明）
- workflow_id: "目标工作流的UUID"

响应示例（字段说明）
- 同 WorkflowResponse

章节来源
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L45-L51)
- [backend/app/schemas/workflow.py](file://backend/app/schemas/workflow.py#L23-L34)

#### 更新工作流
- 方法与路径：PUT /api/workflows/{workflow_id}
- 路径参数
  - workflow_id: 字符串，工作流ID
- 请求体：WorkflowUpdate（支持部分字段更新）
- 成功响应：WorkflowResponse
- 行为说明
  - 仅更新传入的非空字段
  - 提交事务并刷新对象
- 错误处理
  - 未找到时返回404

请求示例（字段说明）
- 可包含 name/description/nodes/edges/viewport/status 中的部分字段

响应示例（字段说明）
- 同 WorkflowResponse

章节来源
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L54-L69)
- [backend/app/schemas/workflow.py](file://backend/app/schemas/workflow.py#L14-L21)
- [backend/app/schemas/workflow.py](file://backend/app/schemas/workflow.py#L23-L34)

#### 删除工作流
- 方法与路径：DELETE /api/workflows/{workflow_id}
- 路径参数
  - workflow_id: 字符串，工作流ID
- 成功响应：{"message": "Workflow deleted"}
- 错误处理
  - 未找到时返回404

请求示例（字段说明）
- workflow_id: "目标工作流的UUID"

响应示例（字段说明）
- message: "Workflow deleted"

章节来源
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L72-L81)

### 错误处理与状态码
- 404 Not Found
  - 场景：获取/更新/删除不存在的工作流ID
  - 处理：抛出HTTP异常，detail为"Workflow not found"
- 200 OK
  - 成功响应：标准JSON对象或列表
- 204 No Content
  - 删除成功时返回空内容（当前实现返回message）

章节来源
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L49-L50)
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L60-L61)
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L76-L77)
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L81-L81)

## 依赖关系分析

```mermaid
classDiagram
class WorkflowRouter {
+post("", response_model=WorkflowResponse)
+get("", response_model=WorkflowListResponse)
+get("/{workflow_id}", response_model=WorkflowResponse)
+put("/{workflow_id}", response_model=WorkflowResponse)
+delete("/{workflow_id}")
}
class WorkflowCreate {
+name : string
+description : string?
+nodes : object[]
+edges : object[]
+viewport : object?
}
class WorkflowUpdate {
+name : string?
+description : string?
+nodes : object[]?
+edges : object[]?
+viewport : object?
+status : string?
}
class WorkflowResponse {
+id : string
+name : string
+description : string?
+nodes : object[]
+edges : object[]
+viewport : object?
+status : string
+created_at : datetime
+updated_at : datetime
}
class WorkflowListResponse {
+items : WorkflowResponse[]
+total : int
}
class WorkflowModel {
+id : string
+name : string
+description : string?
+nodes : object[]
+edges : object[]
+viewport : object?
+status : string
+created_at : datetime
+updated_at : datetime
}
WorkflowRouter --> WorkflowCreate : "创建"
WorkflowRouter --> WorkflowUpdate : "更新"
WorkflowRouter --> WorkflowResponse : "响应"
WorkflowRouter --> WorkflowListResponse : "列表响应"
WorkflowRouter --> WorkflowModel : "读写"
```

图表来源
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L1-L82)
- [backend/app/schemas/workflow.py](file://backend/app/schemas/workflow.py#L1-L40)
- [backend/app/models/workflow.py](file://backend/app/models/workflow.py#L8-L26)

## 性能考量
- 分页策略
  - 使用 offset/limit 进行分页，排序基于 updated_at 降序
  - 优点：实现简单，适合中小规模数据
  - 缺点：大偏移量时性能下降，建议对高频分页场景引入游标分页或索引优化
- 查询优化
  - 列表接口先查总数再分页，避免重复扫描
  - 建议为 id、updated_at 添加索引（当前模型已具备主键索引）
- 异步数据库
  - 使用异步引擎与会话，提升I/O并发能力
- 前端分页
  - 前端默认 page=1, limit=20，与后端一致

章节来源
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L31-L42)
- [backend/app/database.py](file://backend/app/database.py#L1-L26)

## 故障排查指南
- 404未找到
  - 现象：访问不存在的 workflow_id
  - 排查：确认ID是否正确；检查数据库中是否存在该记录
- 创建失败
  - 现象：请求体字段缺失或类型不匹配
  - 排查：核对 WorkFlowCreate 字段；确保 nodes/edges/viewport 结构正确
- 更新失败
  - 现象：传入字段为空导致未更新
  - 排查：使用部分字段更新，确保传入非空字段
- 列表为空
  - 现象：total为0或items为空
  - 排查：确认数据库中是否有数据；检查分页参数是否合理

章节来源
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L49-L50)
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L60-L61)
- [backend/app/routers/workflow.py](file://backend/app/routers/workflow.py#L76-L77)

## 结论
本工作流API提供了完整的工作流生命周期管理能力，采用清晰的数据模型与异步数据库设计，满足中小型项目的使用需求。对于大规模数据与高并发场景，建议引入游标分页、索引优化与缓存策略以进一步提升性能。

## 附录

### 前端调用参考
- 获取全部：GET /api/workflows?page&limit
- 获取单个：GET /api/workflows/{id}
- 创建：POST /api/workflows
- 更新：PUT /api/workflows/{id}
- 删除：DELETE /api/workflows/{id}

章节来源
- [frontend/src/api/workflow.ts](file://frontend/src/api/workflow.ts#L9-L24)
- [frontend/src/types/workflow.ts](file://frontend/src/types/workflow.ts#L27-L45)