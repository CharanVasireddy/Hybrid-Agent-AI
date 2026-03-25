import React, { useState } from 'react';
import axios from 'axios';
import { Play, BarChart3, Activity } from 'lucide-react';

const API_BASE = 'http://localhost:8000';

export default function PerformancePanel({ sessionInfo }) {
  const [isComparing, setIsComparing] = useState(false);
  const [results, setResults] = useState(null);
  
  // Create a default small grid for testing
  const runComparison = async () => {
    setIsComparing(true);
    
    // 15x15 empty grid
    const grid = Array(15).fill().map(() => Array(15).fill(0));
    // Add a simple U-shape obstacle
    for (let r = 3; r < 12; r++) grid[r][7] = 1; // vertical wall
    for (let c = 3; c < 8; c++) grid[11][c] = 1; // bottom horizontal
    for (let c = 3; c < 8; c++) grid[3][c] = 1; // top horizontal
    
    try {
      const payload = {
        grid,
        start: [7, 4],
        goal: [7, 10],
        heuristic: 'manhattan'
      };
      
      const res = await axios.post(`${API_BASE}/compare-algorithms`, payload);
      setResults(res.data.comparison);
      
    } catch (err) {
      console.error(err);
    } finally {
      setIsComparing(false);
    }
  };

  return (
    <div className="w-full glass-panel border border-slate-700/50 rounded-3xl p-8 shadow-xl max-w-4xl mx-auto flex flex-col md:flex-row gap-8 items-center justify-between">
      
      <div className="flex-1 space-y-4">
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2 bg-emerald-500/20 text-emerald-400 rounded-lg">
            <BarChart3 size={24} />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-100">Algorithm Performance</h3>
            <p className="text-xs text-slate-400">BFS vs A* on a predefined maze</p>
          </div>
        </div>
        
        <p className="text-sm text-slate-300 leading-relaxed">
          While BFS explores equally in all directions, A* uses a heuristic to estimate the cost to the goal, pulling the search directly towards the target.
        </p>
        
        <button 
          onClick={runComparison}
          disabled={isComparing}
          className="flex items-center gap-2 px-6 py-2.5 bg-slate-800 hover:bg-slate-700 disabled:bg-slate-800/50 border border-slate-700 text-white rounded-xl transition-all font-medium text-sm"
        >
          {isComparing ? <Activity size={16} className="animate-spin" /> : <Play size={16} />}
          {isComparing ? 'Running Benchmark...' : 'Run Benchmark'}
        </button>
      </div>

      {results && (
        <div className="flex-1 w-full flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-4">
            {/* BFS Card */}
            <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700">
              <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">BFS (Uninformed)</div>
              <div className="flex flex-col gap-1">
                <div className="text-2xl font-black text-slate-200">{results.bfs_nodes}</div>
                <div className="text-xs text-slate-500">Nodes explored</div>
              </div>
              <div className="mt-2 text-xs text-rose-400">{results.bfs_time_ms} ms</div>
            </div>
            
            {/* A* Card */}
            <div className="bg-emerald-950/20 rounded-xl p-4 border border-emerald-900/50">
              <div className="text-xs font-bold text-emerald-500/70 uppercase tracking-wider mb-2">A* (Informed)</div>
              <div className="flex flex-col gap-1">
                <div className="text-2xl font-black text-emerald-400">{results.astar_nodes}</div>
                <div className="text-xs text-slate-500">Nodes explored</div>
              </div>
              <div className="mt-2 text-xs text-emerald-400">{results.astar_time_ms} ms</div>
            </div>
          </div>
          
          <div className="bg-blue-950/20 border border-blue-900/50 rounded-xl p-3 flex justify-between items-center text-sm">
            <span className="text-slate-300 mt-1">Efficiency Gain:</span>
            <strong className="text-blue-400 text-lg font-black">+{results.efficiency_gain}%</strong>
          </div>
        </div>
      )}

    </div>
  );
}
