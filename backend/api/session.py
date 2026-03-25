"""
Session-based state management.
Each session holds independent grid state and game state.
"""

import uuid
import time
from typing import Dict, Any, Optional


class SessionState:
    """State container for a single session."""

    def __init__(self, session_id: str):
        self.session_id = session_id
        self.created_at = time.time()
        self.last_accessed = time.time()

        # Grid / pathfinding state
        self.grid: list = []
        self.grid_rows: int = 0
        self.grid_cols: int = 0
        self.start: Optional[tuple] = None
        self.goal: Optional[tuple] = None
        self.goals: list = []
        self.last_path_result: dict = {}

        # Game state
        self.board: list = [["", "", ""], ["", "", ""], ["", "", ""]]
        self.current_player: str = "X"
        self.game_over: bool = False
        self.winner: Optional[str] = None
        self.move_history: list = []
        self.last_game_result: dict = {}

    def touch(self):
        self.last_accessed = time.time()

    def reset_game(self):
        self.board = [["", "", ""], ["", "", ""], ["", "", ""]]
        self.current_player = "X"
        self.game_over = False
        self.winner = None
        self.move_history = []
        self.last_game_result = {}

    def to_dict(self) -> dict:
        return {
            "session_id": self.session_id,
            "created_at": self.created_at,
            "last_accessed": self.last_accessed,
            "grid_rows": self.grid_rows,
            "grid_cols": self.grid_cols,
            "board": self.board,
            "current_player": self.current_player,
            "game_over": self.game_over,
            "winner": self.winner,
        }


class SessionManager:
    """In-memory session store. No shared global state — each session is independent."""

    def __init__(self, max_sessions: int = 100, ttl_seconds: int = 3600):
        self._sessions: Dict[str, SessionState] = {}
        self._max_sessions = max_sessions
        self._ttl = ttl_seconds

    def create_session(self) -> SessionState:
        self._cleanup_expired()
        session_id = str(uuid.uuid4())
        session = SessionState(session_id)
        self._sessions[session_id] = session
        return session

    def get_session(self, session_id: str) -> Optional[SessionState]:
        session = self._sessions.get(session_id)
        if session:
            if time.time() - session.last_accessed > self._ttl:
                del self._sessions[session_id]
                return None
            session.touch()
        return session

    def get_or_create(self, session_id: Optional[str] = None) -> SessionState:
        if session_id:
            session = self.get_session(session_id)
            if session:
                return session
        return self.create_session()

    def delete_session(self, session_id: str) -> bool:
        if session_id in self._sessions:
            del self._sessions[session_id]
            return True
        return False

    def list_sessions(self) -> list:
        self._cleanup_expired()
        return [s.to_dict() for s in self._sessions.values()]

    def _cleanup_expired(self):
        now = time.time()
        expired = [
            sid for sid, s in self._sessions.items()
            if now - s.last_accessed > self._ttl
        ]
        for sid in expired:
            del self._sessions[sid]


# Singleton
session_manager = SessionManager()
