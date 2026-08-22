"""Tracks the background asyncio.Task (and its cancellation flag) for every
research run currently executing in this process — what `cancel_run` and
graceful shutdown act on.
"""

from __future__ import annotations

import asyncio
from dataclasses import dataclass


@dataclass
class ActiveRun:
    task: asyncio.Task
    cancel_event: asyncio.Event


class RunRegistry:
    def __init__(self) -> None:
        self._runs: dict[str, ActiveRun] = {}

    def register(self, run_id: str, task: asyncio.Task, cancel_event: asyncio.Event) -> None:
        self._runs[run_id] = ActiveRun(task=task, cancel_event=cancel_event)

    def get(self, run_id: str) -> ActiveRun | None:
        return self._runs.get(run_id)

    def active_ids(self) -> list[str]:
        return list(self._runs.keys())

    def cancel(self, run_id: str) -> bool:
        active = self._runs.get(run_id)
        if not active:
            return False
        active.cancel_event.set()
        return True

    def release(self, run_id: str) -> None:
        self._runs.pop(run_id, None)

    async def shutdown(self) -> None:
        """Best-effort cancellation of every in-flight run — called on app shutdown."""
        for run_id, active in list(self._runs.items()):
            active.cancel_event.set()
        tasks = [active.task for active in self._runs.values()]
        if tasks:
            await asyncio.gather(*tasks, return_exceptions=True)
        self._runs.clear()


run_registry = RunRegistry()
