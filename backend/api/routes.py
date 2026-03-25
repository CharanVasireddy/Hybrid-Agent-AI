"""
FastAPI Routes — all endpoints for the Hybrid Intelligent Agent.
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import List, Optional

from algorithms.astar import a_star_search, weighted_a_star, multi_goal_a_star
from algorithms.bfs import bfs_search
from algorithms.minimax import alpha_beta_decision, get_best_move
from agents.hybrid_agent import hybrid_agent
from api.session import session_manager
from api.logging_system import agent_logger

router = APIRouter()


# ── Request / Response Models ─────────────────────────────────────────────

class SolvePathRequest(BaseModel):
    grid: List[List[int]]
    start: List[int]
    goal: List[int]
    heuristic: str = "manhattan"
    weight: float = 1.0
    session_id: Optional[str] = None

class MultiGoalPathRequest(BaseModel):
    grid: List[List[int]]
    start: List[int]
    goals: List[List[int]]
    heuristic: str = "manhattan"
    session_id: Optional[str] = None

class PlayMoveRequest(BaseModel):
    board: List[List[str]]
    player: str = "O"
    session_id: Optional[str] = None

class HybridDecisionRequest(BaseModel):
    description: str
    grid: Optional[List[List[int]]] = None
    start: Optional[List[int]] = None
    goal: Optional[List[int]] = None
    goals: Optional[List[List[int]]] = None
    board_state: Optional[List[List[str]]] = None
    player: str = "O"
    heuristic: str = "manhattan"
    weight: float = 1.0
    session_id: Optional[str] = None

class UpdateEnvironmentRequest(BaseModel):
    session_id: str
    obstacles_add: Optional[List[List[int]]] = []
    obstacles_remove: Optional[List[List[int]]] = []
    new_goal: Optional[List[int]] = None

class CompareRequest(BaseModel):
    grid: List[List[int]]
    start: List[int]
    goal: List[int]
    heuristic: str = "manhattan"
    weight: float = 1.0


# ── Pathfinding Endpoints ─────────────────────────────────────────────────

@router.post("/solve-path")
async def solve_path(req: SolvePathRequest):
    """Run A* pathfinding on a 2D grid."""
    session = session_manager.get_or_create(req.session_id)

    # Store grid state in session
    session.grid = req.grid
    session.start = tuple(req.start)
    session.goal = tuple(req.goal)

    result = a_star_search(
        req.grid, tuple(req.start), tuple(req.goal),
        heuristic=req.heuristic, weight=req.weight,
    )
    session.last_path_result = result

    agent_logger.log_decision(
        session.session_id, "pathfinding", "A*",
        f"Path from {req.start} to {req.goal}",
        result.get("stats", {}),
    )

    return {"session_id": session.session_id, **result}


@router.post("/solve-path-multi")
async def solve_path_multi(req: MultiGoalPathRequest):
    """Multi-goal A* pathfinding."""
    session = session_manager.get_or_create(req.session_id)
    session.grid = req.grid
    session.start = tuple(req.start)
    session.goals = [tuple(g) for g in req.goals]

    result = multi_goal_a_star(
        req.grid, tuple(req.start), [tuple(g) for g in req.goals],
        heuristic=req.heuristic,
    )
    session.last_path_result = result

    agent_logger.log_decision(
        session.session_id, "pathfinding", "Multi-Goal A*",
        f"Path from {req.start} through {len(req.goals)} goals",
        result.get("stats", {}),
    )

    return {"session_id": session.session_id, **result}


# ── Game Endpoints ─────────────────────────────────────────────────────────

@router.post("/play-move")
async def play_move(req: PlayMoveRequest):
    """Get AI move for Tic-Tac-Toe using Alpha-Beta pruning."""
    session = session_manager.get_or_create(req.session_id)
    session.board = req.board

    result = alpha_beta_decision(req.board, req.player)

    if result.get("best_move"):
        r, c = result["best_move"]
        session.board[r][c] = req.player
        session.move_history.append({"player": req.player, "move": [r, c]})

    session.last_game_result = result
    session.game_over = result.get("game_over", False)
    session.winner = result.get("winner")

    agent_logger.log_decision(
        session.session_id, "game", "Alpha-Beta",
        f"Best move for {req.player}: {result.get('best_move')}",
        result.get("stats", {}),
        result.get("explanation", ""),
    )

    return {"session_id": session.session_id, **result}


# ── Hybrid Decision Endpoint ──────────────────────────────────────────────

@router.post("/hybrid-decision")
async def hybrid_decision(req: HybridDecisionRequest):
    """Route task through the Hybrid ADK Agent."""
    session = session_manager.get_or_create(req.session_id)

    result = await hybrid_agent.decide(
        description=req.description,
        grid=req.grid,
        start=req.start,
        goal=req.goal,
        goals=req.goals,
        board_state=req.board_state,
        player=req.player,
        heuristic=req.heuristic,
        weight=req.weight,
    )

    agent_logger.log_decision(
        session.session_id,
        result.get("task_type", "unknown"),
        f"HybridAgent ({result.get('agent_mode', 'unknown')})",
        req.description[:100],
        result.get("result", {}).get("stats", {}),
        result.get("explanation", ""),
    )

    return {"session_id": session.session_id, **result}


# ── Environment Update Endpoint ───────────────────────────────────────────

@router.post("/update-environment")
async def update_environment(req: UpdateEnvironmentRequest):
    """Dynamically update obstacles and trigger replanning."""
    session = session_manager.get_session(req.session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    if not session.grid:
        raise HTTPException(status_code=400, detail="No grid in session. Call /solve-path first.")

    # Add obstacles
    for obs in (req.obstacles_add or []):
        r, c = obs
        if 0 <= r < len(session.grid) and 0 <= c < len(session.grid[0]):
            session.grid[r][c] = 1

    # Remove obstacles
    for obs in (req.obstacles_remove or []):
        r, c = obs
        if 0 <= r < len(session.grid) and 0 <= c < len(session.grid[0]):
            session.grid[r][c] = 0

    # Update goal if provided
    if req.new_goal:
        session.goal = tuple(req.new_goal)

    agent_logger.log_environment_change(
        session.session_id, "obstacle_update",
        {"added": req.obstacles_add, "removed": req.obstacles_remove, "new_goal": req.new_goal},
    )

    # Replan
    if session.start and session.goal:
        result = a_star_search(session.grid, session.start, session.goal)
        session.last_path_result = result

        agent_logger.log_decision(
            session.session_id, "pathfinding", "A* (replan)",
            "Replanning after environment change",
            result.get("stats", {}),
            "Dynamic obstacle change detected — triggered automatic replanning.",
        )

        return {
            "session_id": session.session_id,
            "grid": session.grid,
            "replanned": True,
            "explanation": "Environment changed — A* replanning triggered automatically.",
            **result,
        }

    return {
        "session_id": session.session_id,
        "grid": session.grid,
        "replanned": False,
        "message": "Grid updated. Set start/goal and call /solve-path to plan.",
    }


# ── Algorithm Comparison ──────────────────────────────────────────────────

@router.post("/compare-algorithms")
async def compare_algorithms(req: CompareRequest):
    """Compare BFS vs A* performance on the same grid."""
    bfs_result = bfs_search(req.grid, tuple(req.start), tuple(req.goal))
    astar_result = a_star_search(
        req.grid, tuple(req.start), tuple(req.goal),
        heuristic=req.heuristic, weight=req.weight,
    )

    return {
        "bfs": {
            "path": bfs_result["path"],
            "stats": bfs_result["stats"],
        },
        "astar": {
            "path": astar_result["path"],
            "stats": astar_result["stats"],
        },
        "comparison": {
            "bfs_nodes": bfs_result["stats"]["nodes_explored"],
            "astar_nodes": astar_result["stats"]["nodes_explored"],
            "efficiency_gain": (
                round(
                    (1 - astar_result["stats"]["nodes_explored"] / max(bfs_result["stats"]["nodes_explored"], 1)) * 100,
                    1,
                )
                if bfs_result["stats"]["nodes_explored"] > 0 else 0
            ),
            "bfs_time_ms": bfs_result["stats"]["time_ms"],
            "astar_time_ms": astar_result["stats"]["time_ms"],
        },
    }


# ── Session Management ────────────────────────────────────────────────────

@router.get("/session/{session_id}")
async def get_session(session_id: str):
    session = session_manager.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    return session.to_dict()


@router.delete("/session/{session_id}")
async def delete_session(session_id: str):
    if session_manager.delete_session(session_id):
        return {"deleted": True}
    raise HTTPException(status_code=404, detail="Session not found")


# ── Logs ──────────────────────────────────────────────────────────────────

@router.get("/logs")
async def get_logs(session_id: str = None, event_type: str = None, limit: int = 50):
    return agent_logger.get_logs(session_id, event_type, limit)
