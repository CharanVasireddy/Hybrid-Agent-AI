"""
Logging system for agent decisions and algorithm performance.
"""

import time
import json
from typing import Dict, Any, List
from collections import deque


class AgentLogger:
    """Structured logger that records agent decisions and algorithm metrics."""

    def __init__(self, max_entries: int = 500):
        self._logs: deque = deque(maxlen=max_entries)

    def log_decision(
        self,
        session_id: str,
        task_type: str,
        algorithm: str,
        decision: str,
        stats: Dict[str, Any],
        explanation: str = "",
    ):
        entry = {
            "timestamp": time.time(),
            "session_id": session_id,
            "event": "decision",
            "task_type": task_type,
            "algorithm": algorithm,
            "decision": decision,
            "stats": stats,
            "explanation": explanation,
        }
        self._logs.append(entry)

    def log_performance(
        self,
        session_id: str,
        algorithm: str,
        metrics: Dict[str, Any],
    ):
        entry = {
            "timestamp": time.time(),
            "session_id": session_id,
            "event": "performance",
            "algorithm": algorithm,
            "metrics": metrics,
        }
        self._logs.append(entry)

    def log_environment_change(
        self,
        session_id: str,
        change_type: str,
        details: Dict[str, Any],
    ):
        entry = {
            "timestamp": time.time(),
            "session_id": session_id,
            "event": "environment_change",
            "change_type": change_type,
            "details": details,
        }
        self._logs.append(entry)

    def get_logs(
        self,
        session_id: str = None,
        event_type: str = None,
        limit: int = 50,
    ) -> List[Dict[str, Any]]:
        """Retrieve logs, optionally filtered by session and event type."""
        filtered = list(self._logs)
        if session_id:
            filtered = [e for e in filtered if e.get("session_id") == session_id]
        if event_type:
            filtered = [e for e in filtered if e.get("event") == event_type]
        return filtered[-limit:]

    def clear(self):
        self._logs.clear()


# Singleton
agent_logger = AgentLogger()
