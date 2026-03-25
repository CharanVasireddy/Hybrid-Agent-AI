"""
A* Pathfinding Algorithm Module
Supports: Manhattan, Euclidean, Weighted A*, dynamic obstacles, replanning, multi-goal.
"""

import heapq
import math
import time
from typing import List, Tuple, Optional, Dict, Any


def manhattan_heuristic(a: Tuple[int, int], b: Tuple[int, int]) -> float:
    return abs(a[0] - b[0]) + abs(a[1] - b[1])


def euclidean_heuristic(a: Tuple[int, int], b: Tuple[int, int]) -> float:
    return math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2)


HEURISTICS = {
    "manhattan": manhattan_heuristic,
    "euclidean": euclidean_heuristic,
}


def _get_neighbors(pos: Tuple[int, int], rows: int, cols: int) -> List[Tuple[int, int]]:
    """Get valid 4-directional neighbors."""
    r, c = pos
    neighbors = []
    for dr, dc in [(-1, 0), (1, 0), (0, -1), (0, 1)]:
        nr, nc = r + dr, c + dc
        if 0 <= nr < rows and 0 <= nc < cols:
            neighbors.append((nr, nc))
    return neighbors


def a_star_search(
    grid: List[List[int]],
    start: Tuple[int, int],
    goal: Tuple[int, int],
    heuristic: str = "manhattan",
    weight: float = 1.0,
) -> Dict[str, Any]:
    """
    Run A* (or Weighted A*) search on a 2D grid.

    Args:
        grid: 2D list where 0 = free, 1 = obstacle
        start: (row, col) start position
        goal: (row, col) goal position
        heuristic: "manhattan" or "euclidean"
        weight: heuristic weight (1.0 = standard A*, >1.0 = weighted/greedy)

    Returns:
        dict with keys: path, open_list, closed_list, steps, stats
    """
    t0 = time.perf_counter()
    rows, cols = len(grid), len(grid[0])
    h_func = HEURISTICS.get(heuristic, manhattan_heuristic)

    # Validate
    if grid[start[0]][start[1]] == 1 or grid[goal[0]][goal[1]] == 1:
        return {
            "path": [],
            "open_list": [],
            "closed_list": [],
            "steps": [],
            "stats": {"nodes_explored": 0, "path_length": 0, "time_ms": 0, "success": False},
        }

    # Priority queue: (f_score, counter, node)
    counter = 0
    open_heap = []
    heapq.heappush(open_heap, (0, counter, start))
    counter += 1

    came_from: Dict[Tuple[int, int], Optional[Tuple[int, int]]] = {start: None}
    g_score: Dict[Tuple[int, int], float] = {start: 0}
    f_score: Dict[Tuple[int, int], float] = {start: weight * h_func(start, goal)}

    open_set = {start}
    closed_set = set()
    steps = []  # For visualization: each step records current state

    while open_heap:
        _, _, current = heapq.heappop(open_heap)

        if current in closed_set:
            continue

        open_set.discard(current)
        closed_set.add(current)

        # Record step for visualization
        steps.append({
            "current": list(current),
            "open": [list(n) for n in open_set],
            "closed": [list(n) for n in closed_set],
        })

        if current == goal:
            # Reconstruct path
            path = []
            node = current
            while node is not None:
                path.append(list(node))
                node = came_from[node]
            path.reverse()

            elapsed = (time.perf_counter() - t0) * 1000
            return {
                "path": path,
                "open_list": [list(n) for n in open_set],
                "closed_list": [list(n) for n in closed_set],
                "steps": steps,
                "stats": {
                    "nodes_explored": len(closed_set),
                    "path_length": len(path),
                    "time_ms": round(elapsed, 3),
                    "success": True,
                    "heuristic": heuristic,
                    "weight": weight,
                },
            }

        for neighbor in _get_neighbors(current, rows, cols):
            if neighbor in closed_set:
                continue
            if grid[neighbor[0]][neighbor[1]] == 1:
                continue

            tentative_g = g_score[current] + 1

            if tentative_g < g_score.get(neighbor, float("inf")):
                came_from[neighbor] = current
                g_score[neighbor] = tentative_g
                f = tentative_g + weight * h_func(neighbor, goal)
                f_score[neighbor] = f
                heapq.heappush(open_heap, (f, counter, neighbor))
                counter += 1
                open_set.add(neighbor)

    elapsed = (time.perf_counter() - t0) * 1000
    return {
        "path": [],
        "open_list": [list(n) for n in open_set],
        "closed_list": [list(n) for n in closed_set],
        "steps": steps,
        "stats": {
            "nodes_explored": len(closed_set),
            "path_length": 0,
            "time_ms": round(elapsed, 3),
            "success": False,
            "heuristic": heuristic,
            "weight": weight,
        },
    }


def weighted_a_star(
    grid: List[List[int]],
    start: Tuple[int, int],
    goal: Tuple[int, int],
    weight: float = 1.5,
    heuristic: str = "manhattan",
) -> Dict[str, Any]:
    """Convenience wrapper for Weighted A*."""
    return a_star_search(grid, start, goal, heuristic=heuristic, weight=weight)


def multi_goal_a_star(
    grid: List[List[int]],
    start: Tuple[int, int],
    goals: List[Tuple[int, int]],
    heuristic: str = "manhattan",
) -> Dict[str, Any]:
    """
    Multi-goal pathfinding: visit all goals using greedy nearest-first strategy.
    Returns combined path and stats.
    """
    t0 = time.perf_counter()
    remaining = list(goals)
    current_pos = start
    full_path = [list(start)]
    total_explored = 0
    all_steps = []
    all_open = []
    all_closed = []

    while remaining:
        # Find nearest goal
        h_func = HEURISTICS.get(heuristic, manhattan_heuristic)
        remaining.sort(key=lambda g: h_func(current_pos, g))
        next_goal = remaining.pop(0)

        result = a_star_search(grid, current_pos, next_goal, heuristic=heuristic)

        if not result["stats"]["success"]:
            elapsed = (time.perf_counter() - t0) * 1000
            return {
                "path": full_path,
                "open_list": all_open,
                "closed_list": all_closed,
                "steps": all_steps,
                "goals_reached": len(goals) - len(remaining) - 1,
                "stats": {
                    "nodes_explored": total_explored,
                    "path_length": len(full_path),
                    "time_ms": round(elapsed, 3),
                    "success": False,
                    "unreachable_goal": list(next_goal),
                },
            }

        # Append path (skip first node to avoid duplicates)
        full_path.extend(result["path"][1:])
        total_explored += result["stats"]["nodes_explored"]
        all_steps.extend(result["steps"])
        all_open.extend(result["open_list"])
        all_closed.extend(result["closed_list"])
        current_pos = next_goal

    elapsed = (time.perf_counter() - t0) * 1000
    return {
        "path": full_path,
        "open_list": all_open,
        "closed_list": all_closed,
        "steps": all_steps,
        "goals_reached": len(goals),
        "stats": {
            "nodes_explored": total_explored,
            "path_length": len(full_path),
            "time_ms": round(elapsed, 3),
            "success": True,
        },
    }
