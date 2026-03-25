"""
Hybrid Intelligent Agent using Google ADK.
Routes tasks to A* or Alpha-Beta based on classification.
Falls back to rule-based routing if ADK/API key unavailable.
"""

import json
import os
from typing import Any, Dict, List, Tuple

# Import algorithms
from algorithms.astar import a_star_search, multi_goal_a_star
from algorithms.minimax import alpha_beta_decision

# Attempt to import Google ADK
ADK_AVAILABLE = False
try:
    from google.adk.agents import Agent
    from google.adk.runners import Runner
    from google.adk.sessions import InMemorySessionService
    from google.genai import types

    ADK_AVAILABLE = bool(os.environ.get("GOOGLE_API_KEY"))
except ImportError:
    pass


# ── Tool Definitions (used by both ADK and fallback) ──────────────────────

def tool_a_star_search(
    grid_json: str,
    start_row: int, start_col: int,
    goal_row: int, goal_col: int,
    heuristic: str = "manhattan",
    weight: float = 1.0,
) -> dict:
    """
    Run A* pathfinding on a 2D grid.
    grid_json: JSON string of 2D grid (0=free, 1=obstacle).
    Returns path, explored nodes, and statistics.
    """
    grid = json.loads(grid_json)
    result = a_star_search(grid, (start_row, start_col), (goal_row, goal_col), heuristic, weight)
    return result


def tool_alpha_beta_decision(board_json: str, player: str = "O") -> dict:
    """
    Get the best move in Tic-Tac-Toe using Alpha-Beta pruning.
    board_json: JSON string of 3x3 board (X, O, or empty string).
    player: which player the AI controls.
    Returns best move, decision tree, and pruning statistics.
    """
    board = json.loads(board_json)
    result = alpha_beta_decision(board, player)
    return result


# ── ADK Agent Definition ─────────────────────────────────────────────────

AGENT_INSTRUCTION = """You are HybridAgent — an intelligent orchestrator that routes tasks to the
right algorithm. You have two tools:

1. **tool_a_star_search**: For pathfinding / navigation on a 2D grid.
   Use this when the user describes a navigation problem, finding a route, or
   moving through a grid with obstacles.

2. **tool_alpha_beta_decision**: For adversarial game decisions (Tic-Tac-Toe).
   Use this when the user describes a game scenario, wants the best move, or
   mentions an adversarial situation.

Behavior rules:
- Classify the incoming task first. Explain WHY you chose a particular algorithm.
- If the task involves navigation / routing → use tool_a_star_search.
- If the task involves an adversarial game → use tool_alpha_beta_decision.
- If dynamic changes are detected (environment changed) → trigger replanning with A*.
- Always provide reasoning for your decision.
"""


def _create_adk_agent():
    """Create and return the ADK agent if available."""
    if not ADK_AVAILABLE:
        return None

    agent = Agent(
        name="HybridAgent",
        model="gemini-2.0-flash",
        description="Hybrid intelligent agent that routes tasks to A* or Alpha-Beta algorithms.",
        instruction=AGENT_INSTRUCTION,
        tools=[tool_a_star_search, tool_alpha_beta_decision],
    )
    return agent


# ── Fallback Rule-Based Router ────────────────────────────────────────────

PATHFINDING_KEYWORDS = [
    "path", "navigate", "route", "grid", "obstacle", "maze", "find way",
    "shortest", "start", "goal", "move to", "walk", "travel", "astar", "a*",
]

GAME_KEYWORDS = [
    "game", "tic-tac-toe", "tictactoe", "move", "play", "win", "board",
    "opponent", "minimax", "alpha-beta", "adversarial", "strategy",
]


def _classify_task(description: str) -> str:
    """Rule-based task classification. Returns 'pathfinding' or 'game'."""
    desc_lower = description.lower()
    path_score = sum(1 for kw in PATHFINDING_KEYWORDS if kw in desc_lower)
    game_score = sum(1 for kw in GAME_KEYWORDS if kw in desc_lower)

    if path_score > game_score:
        return "pathfinding"
    elif game_score > path_score:
        return "game"
    # Default to pathfinding if ambiguous
    return "pathfinding"


def _generate_explanation(task_type: str, description: str, result: dict) -> str:
    """Generate human-readable explanation of why an algorithm was selected."""
    if task_type == "pathfinding":
        stats = result.get("stats", {})
        explanation = (
            f"🧭 **A* was selected** because the task was classified as a navigation/pathfinding problem. "
            f"Keywords related to routing and grid traversal were detected in: \"{description[:80]}...\"\n\n"
            f"**Performance**: Explored {stats.get('nodes_explored', 'N/A')} nodes in "
            f"{stats.get('time_ms', 'N/A')}ms. "
        )
        if stats.get("success"):
            explanation += f"Found path of length {stats.get('path_length', 'N/A')}."
        else:
            explanation += "No valid path found — all routes are blocked."
        return explanation
    else:
        stats = result.get("stats", {})
        explanation = (
            f"🎮 **Alpha-Beta Pruning was selected** because the task was classified as an adversarial game decision. "
            f"Keywords related to game strategy were detected in: \"{description[:80]}...\"\n\n"
            f"**Performance**: Evaluated {stats.get('nodes_evaluated', 'N/A')} nodes, "
            f"pruned {stats.get('nodes_pruned', 'N/A')} branches in {stats.get('time_ms', 'N/A')}ms."
        )
        return explanation


# ── Public API ────────────────────────────────────────────────────────────

class HybridAgent:
    """
    Hybrid agent that classifies tasks and routes to the appropriate algorithm.
    Uses Google ADK when available, falls back to rule-based classification.
    """

    def __init__(self):
        self.adk_agent = _create_adk_agent()
        self.mode = "adk" if self.adk_agent else "rule-based"
        self._session_service = None
        self._runner = None

        if self.adk_agent and ADK_AVAILABLE:
            self._session_service = InMemorySessionService()
            self._runner = Runner(
                agent=self.adk_agent,
                app_name="HybridAgentApp",
                session_service=self._session_service,
            )

    async def decide(
        self,
        description: str,
        grid: list = None,
        start: tuple = None,
        goal: tuple = None,
        goals: list = None,
        board_state: list = None,
        player: str = "O",
        heuristic: str = "manhattan",
        weight: float = 1.0,
    ) -> Dict[str, Any]:
        """
        Process a hybrid decision request.
        The agent classifies the task and routes to the right algorithm.
        """
        task_type = _classify_task(description)

        result = {}
        if task_type == "pathfinding":
            if grid is None or start is None or goal is None:
                return {
                    "error": "Pathfinding requires grid, start, and goal parameters.",
                    "task_type": task_type,
                    "agent_mode": self.mode,
                }
            if goals and len(goals) > 1:
                result = multi_goal_a_star(grid, tuple(start), [tuple(g) for g in goals], heuristic)
            else:
                result = a_star_search(grid, tuple(start), tuple(goal), heuristic, weight)
        else:
            if board_state is None:
                return {
                    "error": "Game decision requires board_state parameter.",
                    "task_type": task_type,
                    "agent_mode": self.mode,
                }
            result = alpha_beta_decision(board_state, player)

        if self._runner and ADK_AVAILABLE:
            try:
                prompt = (
                    f"User Request: '{description}'\n\n"
                    f"I have successfully executed the {task_type} algorithm for this request.\n"
                    f"Here is the JSON result containing performance stats and outcomes: {json.dumps(result)}\n\n"
                    "Please provide a direct, helpful, and conversational answer to the user based on their request and this execution result. Explain the outcome in a friendly way without outputting JSON."
                )
                response = await self._runner.run(prompt)
                explanation = getattr(response, 'text', str(response))
            except Exception as e:
                print(f"ADK Error: {e}")
                explanation = _generate_explanation(task_type, description, result)
        else:
            explanation = _generate_explanation(task_type, description, result)

        return {
            "task_type": task_type,
            "agent_mode": self.mode,
            "explanation": explanation,
            "result": result,
        }


# Singleton
hybrid_agent = HybridAgent()
