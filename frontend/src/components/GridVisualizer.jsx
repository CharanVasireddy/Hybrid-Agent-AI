import { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { Play, RotateCcw, Box, Plus, Settings } from 'lucide-react';
import clsx from 'clsx';
import { twMerge } from 'tailwind-merge';

const API_BASE = 'http://localhost:8000';

function cn(...inputs) {
  return twMerge(clsx(inputs));
}

// 0: free, 1: obstacle
const ROWS = 15;
const COLS = 25;

export default function GridVisualizer({
  sessionInfo,
  setSessionInfo,
  onPathStats,
  setLogMessage
}) {
  const [grid, setGrid] = useState(Array(ROWS).fill().map(() => Array(COLS).fill(0)));
  const [start, setStart] = useState([2, 2]);
  const [goal, setGoal] = useState([ROWS - 3, COLS - 3]);
  const [goals, setGoals] = useState([]); // For multi-goal
  
  const [drawMode, setDrawMode] = useState('obstacle'); // obstacle, start, goal, multi-goal
  const [isDrawing, setIsDrawing] = useState(false);
  
  // Animation state
  const [path, setPath] = useState([]);
  const [openSet, setOpenSet] = useState([]);
  const [closedSet, setClosedSet] = useState([]);
  const [isAnimating, setIsAnimating] = useState(false);
  
  // Controls
  const [heuristic, setHeuristic] = useState('manhattan');
  const [weight, setWeight] = useState(1.0);
  const [multiGoalMode, setMultiGoalMode] = useState(false);

  // Reference for animation timeout to cancel
  const animationRef = useRef(null);

  // Initialize session
  useEffect(() => {
    if (!sessionInfo?.id) {
      setSessionInfo({ id: crypto.randomUUID() });
    }
  }, []);

  const clearVisualization = () => {
    setPath([]);
    setOpenSet([]);
    setClosedSet([]);
    if (animationRef.current) clearTimeout(animationRef.current);
    setIsAnimating(false);
  };

  const resetGrid = () => {
    clearVisualization();
    setGrid(Array(ROWS).fill().map(() => Array(COLS).fill(0)));
    setStart([2, 2]);
    setGoal([ROWS - 3, COLS - 3]);
    setGoals([]);
    onPathStats(null);
  };

  const handlePointerDown = (r, c) => {
    setIsDrawing(true);
    applyDrawMode(r, c);
  };

  const handlePointerEnter = (r, c) => {
    if (!isDrawing) return;
    applyDrawMode(r, c);
  };

  const handlePointerUp = () => {
    setIsDrawing(false);
  };

  const applyDrawMode = (r, c) => {
    if (drawMode === 'start') {
      setStart([r, c]);
      clearVisualization();
    } else if (drawMode === 'goal' && !multiGoalMode) {
      setGoal([r, c]);
      clearVisualization();
    } else if (drawMode === 'multi-goal' && multiGoalMode) {
      // Toggle goal
      const exists = goals.findIndex(g => g[0] === r && g[1] === c);
      if (exists !== -1) {
        setGoals(goals.filter((_, i) => i !== exists));
      } else {
        setGoals([...goals, [r, c]]);
      }
      clearVisualization();
    } else if (drawMode === 'obstacle') {
      // Prevent overwriting start/goal
      if ((r === start[0] && c === start[1]) || 
         (!multiGoalMode && r === goal[0] && c === goal[1]) ||
         (multiGoalMode && goals.some(g => g[0] === r && g[1] === c))) {
        return;
      }
      
      const newGrid = [...grid];
      newGrid[r] = [...grid[r]];
      newGrid[r][c] = newGrid[r][c] === 1 ? 0 : 1;
      setGrid(newGrid);
      clearVisualization();
      
      // If path exists and we added an obstacle on it, trigger replan
      if (path.length > 0 && newGrid[r][c] === 1) {
        const onPath = path.some(p => p[0] === r && p[1] === c);
        if (onPath && sessionInfo?.id) {
          triggerReplan(r, c, 1);
        }
      }
    }
  };

  const triggerReplan = async (r, c, val) => {
    try {
      setLogMessage(`Environment changed (obstacle added at ${r},${c}). Replanning...`);
      const payload = {
        session_id: sessionInfo.id,
        obstacles_add: val === 1 ? [[r, c]] : [],
        obstacles_remove: val === 0 ? [[r, c]] : []
      };
      
      const res = await axios.post(`${API_BASE}/update-environment`, payload);
      if (res.data.replanned) {
        setLogMessage(res.data.explanation);
        onPathStats(res.data.stats);
        animateSearch(res.data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const runSearch = async () => {
    if (isAnimating) return;
    
    clearVisualization();
    setIsAnimating(true);
    setLogMessage(`Starting A* search...`);
    
    try {
      let endpoint = `${API_BASE}/solve-path`;
      let payload = {
        grid,
        start,
        heuristic,
        session_id: sessionInfo?.id
      };
      
      if (multiGoalMode) {
        if (goals.length === 0) {
          setLogMessage("Please add at least one goal.");
          setIsAnimating(false);
          return;
        }
        endpoint = `${API_BASE}/solve-path-multi`;
        payload.goals = goals;
      } else {
        payload.goal = goal;
        payload.weight = parseFloat(weight);
      }
      
      const res = await axios.post(endpoint, payload);
      
      if (res.data.stats) {
        onPathStats(res.data.stats);
      }
      
      if (res.data.stats.success) {
        setLogMessage(`Path found! Explored ${res.data.stats.nodes_explored} nodes in ${res.data.stats.time_ms}ms.`);
      } else {
        setLogMessage(`No path found. Destination unreachable.`);
      }
      
      animateSearch(res.data);
      
    } catch (err) {
      console.error(err);
      setLogMessage("Error connecting to backend.");
      setIsAnimating(false);
    }
  };

  const animateSearch = (data) => {
    const { steps, path: finalPath } = data;
    
    if (!steps || steps.length === 0) {
      setPath(finalPath || []);
      setIsAnimating(false);
      return;
    }

    let stepIdx = 0;
    
    const animateStep = () => {
      if (stepIdx >= steps.length) {
        // Done with search, show full path
        setPath(finalPath || []);
        setIsAnimating(false);
        return;
      }
      
      const step = steps[stepIdx];
      setOpenSet(step.open || []);
      setClosedSet(step.closed || []);
      
      stepIdx++;
      // Speed up animation if many steps
      const delay = steps.length > 200 ? 5 : (steps.length > 50 ? 15 : 30);
      animationRef.current = setTimeout(animateStep, delay);
    };
    
    animateStep();
  };

  // Helper to determine cell styling
  const getCellClass = (r, c) => {
    if (r === start[0] && c === start[1]) return 'cell-start';
    if (!multiGoalMode && r === goal[0] && c === goal[1]) return 'cell-goal';
    if (multiGoalMode && goals.some(g => g[0] === r && g[1] === c)) return 'cell-goal';
    
    if (grid[r][c] === 1) return 'cell-obstacle';
    
    // During/after animation
    if (path.some(p => p[0] === r && p[1] === c)) return 'cell-path';
    if (closedSet.some(p => p[0] === r && p[1] === c)) return 'cell-closed';
    if (openSet.some(p => p[0] === r && p[1] === c)) return 'cell-open';
    
    return '';
  };

  return (
    <div className="flex flex-col lg:flex-row gap-8 w-full max-w-7xl mx-auto items-start p-6">
      {/* Sidebar Controls */}
      <div className="flex flex-col gap-6 w-full lg:w-80 glass-panel p-8 rounded-3xl shrink-0">
        <div>
          <h2 className="text-2xl font-black bg-gradient-to-r from-emerald-400 to-indigo-400 bg-clip-text text-transparent tracking-tight">
            A* Pathfinding
          </h2>
          <p className="text-xs text-slate-400 font-medium mt-1 uppercase tracking-widest">Environment Setup</p>
        </div>
        
        <button 
          onClick={runSearch}
          disabled={isAnimating}
          className="flex items-center justify-center gap-2 w-full py-3.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 text-white font-bold rounded-xl transition-all shadow-[0_4px_20px_rgba(79,70,229,0.4)] hover:shadow-[0_4px_30px_rgba(79,70,229,0.6)] hover:-translate-y-0.5 disabled:transform-none disabled:shadow-none cursor-pointer"
        >
          <Play size={18} fill={isAnimating ? "transparent" : "currentColor"} className={isAnimating ? "animate-spin" : ""} />
          {isAnimating ? 'Searching...' : 'Start Navigation'}
        </button>

        <div className="space-y-4">
          <label className="text-[10px] font-black text-indigo-400/60 uppercase tracking-[0.2em]">Draw Mode</label>
          <div className="grid grid-cols-2 gap-3">
            <button 
              onClick={() => setDrawMode('obstacle')}
              className={cn("py-3 rounded-xl border transition-all flex items-center justify-center gap-2 font-semibold text-sm", 
                drawMode === 'obstacle' ? "bg-slate-800 border-indigo-500/50 text-white shadow-[0_0_15px_rgba(99,102,241,0.2)]" : "bg-white/5 border-white/5 text-slate-400 hover:bg-white/10"
              )}
            >
              <Box size={16} /> Walls
            </button>
            <button 
              onClick={() => setDrawMode('start')}
              className={cn("py-3 rounded-xl border transition-all flex items-center justify-center gap-2 font-semibold text-sm", 
                drawMode === 'start' ? "bg-emerald-500/10 border-emerald-500/50 text-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.2)]" : "bg-white/5 border-white/5 text-slate-400 hover:bg-white/10"
              )}
            >
              Start Node
            </button>
            <button 
              onClick={() => {
                setDrawMode(multiGoalMode ? 'multi-goal' : 'goal');
              }}
              className={cn("py-3 rounded-xl border transition-all flex items-center justify-center gap-2 col-span-2 font-semibold text-sm", 
                drawMode.includes('goal') ? "bg-rose-500/10 border-rose-500/50 text-rose-400 shadow-[0_0_15px_rgba(244,63,94,0.2)]" : "bg-white/5 border-white/5 text-slate-400 hover:bg-white/10"
              )}
            >
              <Plus size={16} /> 
              {multiGoalMode ? 'Add Target Goals' : 'Set Target Goal'}
            </button>
          </div>
        </div>

        <div className="space-y-5 pt-6 border-t border-white/10">
          <label className="text-[10px] font-black text-indigo-400/60 uppercase tracking-[0.2em] flex items-center gap-2">
            <Settings size={14} /> Algorithm Settings
          </label>
          
          <div className="flex flex-col gap-2 relative">
            <span className="text-xs font-semibold text-slate-400">Heuristic</span>
            <div className="relative">
              <select 
                value={heuristic}
                onChange={(e) => setHeuristic(e.target.value)}
                className="w-full bg-[#030712]/50 border border-white/10 rounded-xl px-4 py-3 text-sm text-slate-200 outline-none focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500/50 transition-all appearance-none cursor-pointer"
              >
                <option value="manhattan">Manhattan (Grid paths)</option>
                <option value="euclidean">Euclidean (Straight line)</option>
              </select>
            </div>
          </div>

          {!multiGoalMode && (
            <div className="flex flex-col gap-3">
              <div className="flex justify-between items-center">
                <span className="text-xs font-semibold text-slate-400">Weight: <span className="text-white font-bold">{weight}</span></span>
                <span className={cn("text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded flex items-center", weight > 1 ? "bg-rose-500/20 text-rose-300" : "bg-emerald-500/20 text-emerald-300")}>
                  {weight > 1 ? 'Greedy' : 'Optimal'}
                </span>
              </div>
              <input 
                type="range" min="1" max="5" step="0.5" 
                value={weight} onChange={(e) => setWeight(parseFloat(e.target.value))}
                className="w-full h-2 bg-white/10 rounded-lg appearance-none cursor-pointer hover:bg-white/20 transition-colors accent-indigo-500"
              />
            </div>
          )}

          <div className="flex items-center gap-4 pt-3 bg-white/5 px-4 py-3 rounded-xl border border-white/5 cursor-pointer hover:bg-white/10 transition-colors"
               onClick={() => {
                 setMultiGoalMode(!multiGoalMode);
                 setGoals([]);
                 setDrawMode('obstacle');
                 clearVisualization();
               }}>
            <div 
              className={cn("w-11 h-6 rounded-full transition-colors relative shadow-inner", 
                multiGoalMode ? "bg-indigo-500" : "bg-slate-700"
              )}
            >
              <div className={cn("w-4 h-4 rounded-full bg-white absolute top-1 shadow-sm transition-transform duration-300", 
                multiGoalMode ? "translate-x-6" : "translate-x-1"
              )} />
            </div>
            <span className="text-sm font-semibold text-slate-300 leading-tight">Multi-Goal Routing</span>
          </div>
        </div>

        <button 
          onClick={resetGrid}
          className="flex items-center justify-center gap-2 w-full py-3 mt-4 bg-transparent hover:bg-white/5 border border-white/10 text-slate-300 rounded-xl transition-all cursor-pointer font-semibold text-sm hover:text-white"
        >
          <RotateCcw size={16} />
          Wipe Grid
        </button>
      </div>

      {/* Grid Canvas */}
      <div 
        className="flex-1 glass-panel p-4 md:p-10 rounded-3xl flex items-center justify-center overflow-x-auto min-h-[500px]"
        onMouseLeave={handlePointerUp}
      >
        <div 
          className="grid gap-[1px] md:gap-1 p-2 bg-white/5 border border-white/10 rounded-2xl shadow-inner backdrop-blur-md"
          style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))` }}
        >
          {grid.map((row, r) => (
            row.map((val, c) => (
              <div
                key={`${r}-${c}`}
                onMouseDown={() => handlePointerDown(r, c)}
                onMouseEnter={() => handlePointerEnter(r, c)}
                onMouseUp={handlePointerUp}
                className={cn(
                  "grid-cell bg-[#030712]/50 hover:bg-white/10",
                  getCellClass(r, c)
                )}
              />
            ))
          ))}
        </div>
      </div>
    </div>
  );
}
