"""
BFS (Breadth-First Search) Module — for performance comparison with A*.
"""

import time
from collections import deque
from typing import List, Tuple, Dict, Any, Optional


def _get_neighbors(pos: Tuple[int, int], rows: int, cols: int) -> List[Tuple[int, int]]:
    r, c = pos
    neighbors = []
    for dr, dc in [(-1, 0), (1, 0), (0, -1), (0, 1)]:
        nr, nc = r + dr, c + dc
        if 0 <= nr < rows and 0 <= nc < cols:
            neighbors.append((nr, nc))
    return neighbors


def bfs_search(
    grid: List[List[int]],
    start: Tuple[int, int],
    goal: Tuple[int, int],
) -> Dict[str, Any]:
    """
    BFS on a 2D grid.

    Args:
        grid: 2D list, 0 = free, 1 = obstacle
        start: (row, col)
        goal: (row, col)

    Returns:
        dict with path, explored nodes, steps, stats
    """
    t0 = time.perf_counter()
    rows, cols = len(grid), len(grid[0])

    if grid[start[0]][start[1]] == 1 or grid[goal[0]][goal[1]] == 1:
        return {
            "path": [],
            "explored": [],
            "steps": [],
            "stats": {"nodes_explored": 0, "path_length": 0, "time_ms": 0, "success": False},
        }

    queue = deque([start])
    came_from: Dict[Tuple[int, int], Optional[Tuple[int, int]]] = {start: None}
    visited = {start}
    steps = []

    while queue:
        current = queue.popleft()

        steps.append({
            "current": list(current),
            "explored": [list(n) for n in visited],
        })

        if current == goal:
            path = []
            node = current
            while node is not None:
                path.append(list(node))
                node = came_from[node]
            path.reverse()
            elapsed = (time.perf_counter() - t0) * 1000
            return {
                "path": path,
                "explored": [list(n) for n in visited],
                "steps": steps,
                "stats": {
                    "nodes_explored": len(visited),
                    "path_length": len(path),
                    "time_ms": round(elapsed, 3),
                    "success": True,
                },
            }

        for neighbor in _get_neighbors(current, rows, cols):
            if neighbor not in visited and grid[neighbor[0]][neighbor[1]] == 0:
                visited.add(neighbor)
                came_from[neighbor] = current
                queue.append(neighbor)

    elapsed = (time.perf_counter() - t0) * 1000
    return {
        "path": [],
        "explored": [list(n) for n in visited],
        "steps": steps,
        "stats": {
            "nodes_explored": len(visited),
            "path_length": 0,
            "time_ms": round(elapsed, 3),
            "success": False,
        },
    }
