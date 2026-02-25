import asyncio
import json
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.database import get_db, async_session
from app.models.workflow import Workflow
from app.models.execution import ExecutionRecord, NodeExecutionLog
from app.schemas.execution import ExecutionRunRequest, ExecutionResponse, NodeLogResponse
from app.engine.executor import WorkflowExecutor

router = APIRouter(prefix="/api/executions", tags=["executions"])

# Store active execution event queues keyed by execution_id
_event_queues: dict[str, asyncio.Queue] = {}


@router.post("/run", response_model=ExecutionResponse)
async def run_execution(req: ExecutionRunRequest, db: AsyncSession = Depends(get_db)):
    # Load workflow
    result = await db.execute(
        select(Workflow).where(Workflow.id == req.workflow_id)
    )
    workflow = result.scalar_one_or_none()
    if not workflow:
        raise HTTPException(status_code=404, detail="Workflow not found")

    # Create execution record
    execution = ExecutionRecord(
        workflow_id=req.workflow_id,
        status="pending",
        input_data=req.input_data,
    )
    db.add(execution)
    await db.commit()
    await db.refresh(execution)

    # Create event queue for SSE
    event_queue: asyncio.Queue = asyncio.Queue()
    _event_queues[execution.id] = event_queue

    # Launch background task
    nodes = workflow.nodes if isinstance(workflow.nodes, list) else []
    edges = workflow.edges if isinstance(workflow.edges, list) else []

    asyncio.create_task(
        _run_workflow(execution.id, execution.workflow_id, execution.input_data or {}, nodes, edges, event_queue)
    )

    return execution


async def _run_workflow(
    execution_id: str,
    workflow_id: str,
    input_data: dict,
    nodes: list,
    edges: list,
    event_queue: asyncio.Queue,
):
    try:
        async with async_session() as db:
            result = await db.execute(
                select(ExecutionRecord).where(ExecutionRecord.id == execution_id)
            )
            execution = result.scalar_one()

            executor = WorkflowExecutor(db=db, event_queue=event_queue)
            await executor.execute(execution, nodes, edges)
    except Exception as e:
        await event_queue.put({
            "event": "execution_error",
            "data": {"error": str(e)},
        })
    finally:
        # Signal stream end
        await event_queue.put(None)
        _event_queues.pop(execution_id, None)


@router.get("/{execution_id}/stream")
async def stream_execution(execution_id: str):
    event_queue = _event_queues.get(execution_id)
    if not event_queue:
        raise HTTPException(status_code=404, detail="No active execution stream")

    async def event_generator():
        while True:
            msg = await event_queue.get()
            if msg is None:
                break
            event_type = msg["event"]
            data = json.dumps(msg["data"], ensure_ascii=False)
            yield f"event: {event_type}\ndata: {data}\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@router.get("/{execution_id}", response_model=ExecutionResponse)
async def get_execution(execution_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(ExecutionRecord).where(ExecutionRecord.id == execution_id)
    )
    execution = result.scalar_one_or_none()
    if not execution:
        raise HTTPException(status_code=404, detail="Execution not found")
    return execution


@router.get("/{execution_id}/logs", response_model=list[NodeLogResponse])
async def get_execution_logs(execution_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(NodeExecutionLog)
        .where(NodeExecutionLog.execution_id == execution_id)
        .order_by(NodeExecutionLog.sequence_order)
    )
    return list(result.scalars().all())
