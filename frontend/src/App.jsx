import { useState } from 'react';
import axios from 'axios';
import { Route, MapPin, Gamepad2, BrainCircuit, Play } from 'lucide-react';
import GridVisualizer from './components/GridVisualizer';
import GameBoard from './components/GameBoard';
import DecisionTree from './components/DecisionTree';
import ExplanationPanel from './components/ExplanationPanel';
import PerformancePanel from './components/PerformancePanel';
import clsx from 'clsx';
import { twMerge } from 'tailwind-merge';

const API_BASE = 'http://localhost:8000';

function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export default function App() {
  const [activeTab, setActiveTab] = useState('pathfinding');
  const [sessionInfo, setSessionInfo] = useState({ id: null });
  
  // Shared State
  const [logMessage, setLogMessage] = useState('');
  const [logType, setLogType] = useState('info'); // info, success
  
  // A* State
  const [pathStats, setPathStats] = useState(null);
  
  // Alpha-Beta State
  const [gameStats, setGameStats] = useState(null);
  const [treeData, setTreeData] = useState(null);

  // Hybrid Demo State
  const [hybridInput, setHybridInput] = useState('');
  const [isProcessingHybrid, setIsProcessingHybrid] = useState(false);

  const tabs = [
    { id: 'pathfinding', label: 'Pathfinding (A*)', icon: MapPin },
    { id: 'game', label: 'Game Theory (Alpha-Beta)', icon: Gamepad2 },
    { id: 'hybrid', label: 'Hybrid Demo (ADK Agent)', icon: BrainCircuit },
  ];

  const handleHybridSubmit = async (e) => {
    e.preventDefault();
    if (!hybridInput.trim()) return;

    setIsProcessingHybrid(true);
    setLogMessage('HybridAgent is analyzing the task...');
    setLogType('info');
    
    // We send dummy board/grid state for the demo
    const dummyGrid = Array(15).fill().map(() => Array(15).fill(0));
    dummyGrid[5][5] = 1; dummyGrid[5][6] = 1; // some obstacles
    
    const dummyBoard = [
      ["X", "O", "X"],
      ["", "O", ""],
      ["", "X", ""]
    ];

    try {
      const payload = {
        session_id: sessionInfo?.id,
        description: hybridInput,
        grid: dummyGrid,
        start: [2, 2],
        goal: [12, 12],
        board_state: dummyBoard,
        player: "O"
      };
      
      const res = await axios.post(`${API_BASE}/hybrid-decision`, payload);
      const data = res.data;
      
      setLogMessage(data.explanation || `Task classified as: ${data.task_type}`);
      setLogType('success');
      
      if (data.task_type === 'pathfinding') {
        const result = data.result || {};
        if (result.stats) setPathStats(result.stats);
        
        // Switch context
        setTimeout(() => setActiveTab('pathfinding'), 4000);
      } else {
        const result = data.result || {};
        if (result.stats) setGameStats(result.stats);
        if (result.decision_tree) setTreeData(result.decision_tree);
        
        // Switch context
        setTimeout(() => setActiveTab('game'), 5000);
      }
      
    } catch (err) {
      console.error(err);
      setLogMessage('Error connecting to HybridAgent backend.');
    } finally {
      setIsProcessingHybrid(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#030712] text-slate-100 font-sans selection:bg-indigo-500/30 overflow-x-hidden relative">
      <div className="fixed inset-0 bg-grid-pattern z-0 pointer-events-none opacity-50"></div>
      
      {/* Header */}
      <header className="bg-[#030712]/60 backdrop-blur-2xl border-b border-indigo-500/10 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between relative z-10">
          <div className="flex items-center gap-4 group cursor-default">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 via-purple-500 to-rose-500 flex items-center justify-center p-[1px] shadow-lg shadow-indigo-500/20 group-hover:shadow-indigo-500/40 transition-shadow duration-500">
              <div className="w-full h-full bg-[#030712]/80 backdrop-blur-md rounded-2xl flex items-center justify-center group-hover:bg-[#030712]/60 transition-colors">
                <Route className="text-indigo-400 group-hover:text-indigo-300 transition-colors hidden" size={0} />
                <BrainCircuit className="text-indigo-300" size={24} />
              </div>
            </div>
            <div>
              <h1 className="text-2xl font-black tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white via-indigo-200 to-indigo-400 drop-shadow-sm">
                Nexus Agent
              </h1>
              <p className="text-[10px] text-indigo-400/80 font-bold tracking-[0.2em] uppercase mt-0.5">Intelligent Orchestrator</p>
            </div>
          </div>

          <div className="hidden md:flex bg-white/5 border border-white/10 p-1.5 rounded-2xl text-sm font-semibold backdrop-blur-md shadow-inner">
            {tabs.map(tab => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setLogMessage('');
                  }}
                  className={cn(
                    "flex items-center gap-2 px-5 py-2.5 rounded-xl transition-all duration-300 ease-out relative overflow-hidden",
                    isActive 
                      ? "text-white shadow-[0_0_20px_rgba(99,102,241,0.2)]" 
                      : "text-slate-400 hover:text-white hover:bg-white/5"
                  )}
                >
                  {isActive && (
                    <div className="absolute inset-0 bg-gradient-to-r from-indigo-500/20 to-purple-500/20 rounded-xl"></div>
                  )}
                  {isActive && (
                    <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-indigo-400 to-transparent opacity-50"></div>
                  )}
                  <div className="relative z-10 flex items-center gap-2">
                    <Icon size={16} className={isActive ? (
                      tab.id === 'game' ? 'text-rose-400' : 'text-indigo-400'
                    ) : 'opacity-70'} />
                    {tab.label}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="pb-24 pt-8 relative z-10">
        
        {/* Universal Explanation Panel */}
        {logMessage && (
          <div className="px-6 pb-6 animate-in slide-in-from-top flex justify-center">
            <ExplanationPanel message={logMessage} type={logType} />
          </div>
        )}

        {/* Tab Content */}
        {activeTab === 'pathfinding' && (
          <div className="space-y-8 animate-in fade-in duration-500">
            <GridVisualizer 
              sessionInfo={sessionInfo} 
              setSessionInfo={setSessionInfo}
              onPathStats={setPathStats}
              setLogMessage={(msg) => { setLogMessage(msg); setLogType('info'); }}
            />
            
            <div className="max-w-7xl mx-auto px-6">
              <PerformancePanel sessionInfo={sessionInfo} />
            </div>
          </div>
        )}

        {activeTab === 'game' && (
          <div className="space-y-6 max-w-7xl mx-auto animate-in fade-in duration-500 px-6">
            <GameBoard 
              sessionInfo={sessionInfo}
              setSessionInfo={setSessionInfo}
              onGameStats={setGameStats}
              onTreeUpdate={setTreeData}
              setLogMessage={(msg) => { setLogMessage(msg); setLogType('info'); }}
            />
            
            <div className="w-full">
              <DecisionTree treeData={treeData} stats={gameStats} />
            </div>
          </div>
        )}

        {activeTab === 'hybrid' && (
          <div className="max-w-4xl mx-auto px-6 animate-in zoom-in-95 duration-500">
            <div className="glass-panel rounded-3xl p-8 md:p-14 text-center relative overflow-hidden group hover:border-indigo-500/30 transition-colors duration-500">
              <div className="absolute top-0 right-0 p-40 bg-indigo-500/10 blur-[120px] rounded-full pointer-events-none group-hover:bg-indigo-500/20 transition-all duration-700" />
              <div className="absolute bottom-0 left-0 p-40 bg-rose-500/10 blur-[120px] rounded-full pointer-events-none group-hover:bg-rose-500/20 transition-all duration-700" />
              
              <div className="relative z-10 space-y-10">
                <div className="mx-auto w-24 h-24 bg-gradient-to-tr from-indigo-500 to-purple-500 rounded-3xl flex items-center justify-center shadow-[0_0_40px_rgba(99,102,241,0.3)] p-[1px]">
                  <div className="w-full h-full bg-[#030712]/90 rounded-3xl flex items-center justify-center">
                    <BrainCircuit className="text-indigo-400" size={48} />
                  </div>
                </div>
                
                <div>
                  <h2 className="text-4xl md:text-5xl font-black mb-6 tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-400">
                    Talk to Nexus
                  </h2>
                  <p className="text-slate-400 max-w-xl mx-auto leading-relaxed text-lg">
                    This orchestrator understands natural language, classifies intent via ADK, and intelligently routes execution to <span className="text-emerald-400 font-medium bg-emerald-500/10 px-2 py-0.5 rounded-md">Pathfinding</span> or <span className="text-rose-400 font-medium bg-rose-500/10 px-2 py-0.5 rounded-md">Game Theory</span> engines.
                  </p>
                </div>

                <form onSubmit={handleHybridSubmit} className="max-w-2xl mx-auto relative group/form">
                  <div className="absolute -inset-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-rose-500 rounded-2xl blur opacity-20 group-hover/form:opacity-50 transition duration-500"></div>
                  <div className="relative flex items-center bg-[#030712]/80 backdrop-blur-xl border border-white/10 rounded-2xl overflow-hidden shadow-2xl focus-within:border-indigo-500/50 transition-colors">
                    <input
                      type="text"
                      className="w-full bg-transparent px-8 py-5 text-slate-100 placeholder:text-slate-500 focus:outline-none text-lg"
                      placeholder="e.g., Navigate the grid dynamically..."
                      value={hybridInput}
                      onChange={(e) => setHybridInput(e.target.value)}
                      disabled={isProcessingHybrid}
                    />
                    <button
                      type="submit"
                      disabled={isProcessingHybrid || !hybridInput.trim()}
                      className="mr-3 p-3 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:text-slate-500 rounded-xl font-bold transition-all flex items-center justify-center text-white"
                      title="Submit to Agent"
                    >
                      {isProcessingHybrid ? (
                        <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      ) : (
                        <Play fill="currentColor" size={20} />
                      )}
                    </button>
                  </div>
                </form>

                <div className="flex flex-wrap justify-center gap-3 pt-6">
                  <span className="text-[10px] font-black text-indigo-400/60 uppercase tracking-[0.2em] block w-full mb-2">Try these commands</span>
                  {[
                    "Find the shortest route avoiding obstacles",
                    "What's the best move in my Tic-Tac-Toe game?",
                    "Navigate the grid dynamically",
                    "I want to win against my opponent"
                  ].map((preset, i) => (
                    <button
                      key={i}
                      onClick={() => setHybridInput(preset)}
                      className="text-sm bg-white/5 hover:bg-white/10 border border-white/10 px-4 py-2 rounded-full text-slate-300 transition-all hover:-translate-y-0.5"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

      </main>
    </div>
  );
}
