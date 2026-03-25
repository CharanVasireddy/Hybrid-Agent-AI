"""
Minimax with Alpha-Beta Pruning — Tic-Tac-Toe Implementation
Returns best move, decision tree, and pruning statistics.
"""

import time
import copy
from typing import List, Dict, Any, Optional, Tuple

# Board constants
X = "X"
O = "O"
EMPTY = ""


def _check_winner(board: List[List[str]]) -> Optional[str]:
    """Check if there's a winner. Returns 'X', 'O', or None."""
    lines = []
    # Rows
    for r in range(3):
        lines.append([board[r][0], board[r][1], board[r][2]])
    # Cols
    for c in range(3):
        lines.append([board[0][c], board[1][c], board[2][c]])
    # Diagonals
    lines.append([board[0][0], board[1][1], board[2][2]])
    lines.append([board[0][2], board[1][1], board[2][0]])

    for line in lines:
        if line[0] == line[1] == line[2] and line[0] != EMPTY:
            return line[0]
    return None


def _is_board_full(board: List[List[str]]) -> bool:
    return all(board[r][c] != EMPTY for r in range(3) for c in range(3))


def _get_available_moves(board: List[List[str]]) -> List[Tuple[int, int]]:
    return [(r, c) for r in range(3) for c in range(3) if board[r][c] == EMPTY]


def _evaluate(board: List[List[str]]) -> int:
    """Evaluate board: +10 for X win, -10 for O win, 0 for draw/ongoing."""
    winner = _check_winner(board)
    if winner == X:
        return 10
    elif winner == O:
        return -10
    return 0


def _minimax_alpha_beta(
    board: List[List[str]],
    depth: int,
    alpha: float,
    beta: float,
    is_maximizing: bool,
    tree: Dict[str, Any],
    stats: Dict[str, int],
) -> int:
    """
    Minimax with Alpha-Beta pruning.
    Builds the decision tree as a side-effect for visualization.
    """
    stats["nodes_evaluated"] += 1

    score = _evaluate(board)
    if score != 0:
        tree["score"] = score
        tree["type"] = "terminal"
        return score

    if _is_board_full(board):
        tree["score"] = 0
        tree["type"] = "terminal"
        return 0

    tree["children"] = []
    tree["type"] = "max" if is_maximizing else "min"

    if is_maximizing:
        max_eval = float("-inf")
        for r, c in _get_available_moves(board):
            board[r][c] = X
            child_node = {"move": [r, c], "alpha": str(alpha), "beta": str(beta), "pruned": False}
            val = _minimax_alpha_beta(board, depth + 1, alpha, beta, False, child_node, stats)
            board[r][c] = EMPTY
            child_node["score"] = val
            tree["children"].append(child_node)

            max_eval = max(max_eval, val)
            alpha = max(alpha, val)
            if beta <= alpha:
                stats["nodes_pruned"] += 1
                # Mark remaining moves as pruned
                remaining = _get_available_moves(board)
                idx = [(r2, c2) for r2, c2 in remaining]
                for pr, pc in idx:
                    tree["children"].append({
                        "move": [pr, pc],
                        "pruned": True,
                        "score": None,
                        "type": "pruned",
                    })
                break

        tree["score"] = max_eval
        return max_eval
    else:
        min_eval = float("inf")
        for r, c in _get_available_moves(board):
            board[r][c] = O
            child_node = {"move": [r, c], "alpha": str(alpha), "beta": str(beta), "pruned": False}
            val = _minimax_alpha_beta(board, depth + 1, alpha, beta, True, child_node, stats)
            board[r][c] = EMPTY
            child_node["score"] = val
            tree["children"].append(child_node)

            min_eval = min(min_eval, val)
            beta = min(beta, val)
            if beta <= alpha:
                stats["nodes_pruned"] += 1
                remaining = _get_available_moves(board)
                idx = [(r2, c2) for r2, c2 in remaining]
                for pr, pc in idx:
                    tree["children"].append({
                        "move": [pr, pc],
                        "pruned": True,
                        "score": None,
                        "type": "pruned",
                    })
                break

        tree["score"] = min_eval
        return min_eval


def get_best_move(
    board: List[List[str]], player: str = X
) -> Dict[str, Any]:
    """
    Get the best move for the given player using Minimax + Alpha-Beta.

    Args:
        board: 3x3 Tic-Tac-Toe board
        player: 'X' or 'O'

    Returns:
        dict with best_move, score, decision_tree, stats
    """
    t0 = time.perf_counter()
    is_maximizing = player == X
    stats = {"nodes_evaluated": 0, "nodes_pruned": 0}

    best_move = None
    best_score = float("-inf") if is_maximizing else float("inf")
    root_tree = {"move": "root", "children": [], "type": "max" if is_maximizing else "min"}

    for r, c in _get_available_moves(board):
        board_copy = copy.deepcopy(board)
        board_copy[r][c] = player
        child_tree = {"move": [r, c], "alpha": "-inf", "beta": "inf", "pruned": False}

        score = _minimax_alpha_beta(
            board_copy, 0,
            float("-inf"), float("inf"),
            not is_maximizing,
            child_tree, stats,
        )
        child_tree["score"] = score
        root_tree["children"].append(child_tree)

        if is_maximizing:
            if score > best_score:
                best_score = score
                best_move = [r, c]
        else:
            if score < best_score:
                best_score = score
                best_move = [r, c]

    root_tree["score"] = best_score
    elapsed = (time.perf_counter() - t0) * 1000

    # Determine game state
    winner = _check_winner(board)
    game_over = winner is not None or _is_board_full(board)

    return {
        "best_move": best_move,
        "score": best_score,
        "decision_tree": root_tree,
        "stats": {
            "nodes_evaluated": stats["nodes_evaluated"],
            "nodes_pruned": stats["nodes_pruned"],
            "time_ms": round(elapsed, 3),
        },
        "game_over": game_over,
        "winner": winner,
    }


def alpha_beta_decision(board_state: List[List[str]], player: str = "O") -> Dict[str, Any]:
    """
    ADK-compatible wrapper: takes a board state and returns AI decision.
    The AI plays as the specified player.
    """
    result = get_best_move(board_state, player)

    explanation = ""
    if result["best_move"]:
        r, c = result["best_move"]
        explanation = (
            f"Alpha-Beta pruning evaluated {result['stats']['nodes_evaluated']} nodes, "
            f"pruned {result['stats']['nodes_pruned']} branches. "
            f"Best move is row {r}, col {c} with score {result['score']}. "
        )
        if result["score"] > 0:
            explanation += f"Player {player} is in a winning position."
        elif result["score"] < 0:
            explanation += f"Player {player} is in a losing position, playing best defense."
        else:
            explanation += "The game is heading towards a draw with optimal play."
    else:
        explanation = "No moves available — the game is over."

    result["explanation"] = explanation
    return result
