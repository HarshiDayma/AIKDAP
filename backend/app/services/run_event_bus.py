"""In-process pub/sub for live run progress.

The background task executing a research run publishes every `AgentEvent`
here; any number of SSE subscribers (multiple browser tabs, a reconnect after
a network blip) can attach to the same run and each gets its own queue plus an
immediate snapshot catch-up so a late subscriber isn't missing the agents that
already finished.

Single-process only — fine for this deployment shape (one FastAPI worker owns
a run's background task). A multi-worker deployment would swap this for a
Redis pub/sub channel behind the same interface.
"""

from __future__ import annotations

import asyncio
from dataclasses import dataclass, field
from typing import Optional


@dataclass
class RunChannel:
    agent_progress: dict[str, dict] = field(default_factory=dict)
    agent_started_at: dict[str, float] = field(default_factory=dict)
    agent_completed_at: dict[str, float] = field(default_factory=dict)
    agent_logs: dict[str, list[dict]] = field(default_factory=dict)
    status: str = "queued"
    overall_progress: int = 0
    subscribers: set[asyncio.Queue] = field(default_factory=set)
    done: bool = False
    error: Optional[str] = None


class RunEventBus:
    def __init__(self) -> None:
        self._channels: dict[str, RunChannel] = {}
        self._lock = asyncio.Lock()

    async def _get_channel(self, run_id: str) -> RunChannel:
        async with self._lock:
            channel = self._channels.get(run_id)
            if channel is None:
                channel = RunChannel()
                self._channels[run_id] = channel
            return channel

    async def publish(self, run_id: str, event: dict) -> None:
        channel = await self._get_channel(run_id)
        agent = event.get("agent")
        if agent:
            channel.agent_progress[agent] = event
            state = event.get("state")
            timestamp = event.get("timestamp")
            if state == "running" and agent not in channel.agent_started_at:
                channel.agent_started_at[agent] = timestamp
            if state in ("completed", "failed"):
                channel.agent_completed_at[agent] = timestamp
            if event.get("log_message"):
                channel.agent_logs.setdefault(agent, []).append(event)
        for queue in list(channel.subscribers):
            queue.put_nowait(event)

    async def set_status(self, run_id: str, status: str, overall_progress: int) -> None:
        channel = await self._get_channel(run_id)
        channel.status = status
        channel.overall_progress = overall_progress

    async def mark_done(self, run_id: str, *, error: Optional[str] = None) -> None:
        channel = await self._get_channel(run_id)
        channel.done = True
        channel.error = error
        for queue in list(channel.subscribers):
            queue.put_nowait(None)  # sentinel: stream should close

    async def subscribe(self, run_id: str) -> tuple[RunChannel, asyncio.Queue]:
        channel = await self._get_channel(run_id)
        queue: asyncio.Queue = asyncio.Queue(maxsize=256)
        channel.subscribers.add(queue)
        return channel, queue

    async def unsubscribe(self, run_id: str, queue: asyncio.Queue) -> None:
        channel = self._channels.get(run_id)
        if channel:
            channel.subscribers.discard(queue)

    def snapshot(self, run_id: str) -> Optional[RunChannel]:
        return self._channels.get(run_id)

    def cleanup(self, run_id: str) -> None:
        self._channels.pop(run_id, None)


run_event_bus = RunEventBus()
