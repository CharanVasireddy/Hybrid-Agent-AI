import { useState, useEffect } from 'react';
import axios from 'axios';
import { RefreshCw, PlayCircle } from 'lucide-react';
import clsx from 'clsx';
import { twMerge } from 'tailwind-merge';

const API_BASE = 'http://localhost:8000';

function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export default function GameBoard({
  sessionInfo,
  setSessionInfo,
  onGameStats,
  setLogMessage,
  onTreeUpdate
}) {
  const [board, setBoard] = useState([
    ["", "", ""],
    ["", "", ""],
    ["", "", ""]
  ]);
  
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [winner, setWinner] = useState(null);
  
  // AI is always O, Human is always X
  const AI_PLAYER = "O";
  const HUMAN_PLAYER = "X";

  // Initialize session
  useEffect(() => {
    if (!sessionInfo?.id) {
      setSessionInfo({ id: crypto.randomUUID() });
    }
  }, []);

  const resetGame = () => {
    setBoard([["", "", ""], ["", "", ""], ["", "", ""]]);
    setGameOver(false);
    setWinner(null);
    onGameStats(null);
    onTreeUpdate(null);
    setLogMessage("Game reset. You play as X. Your turn!");
  };

  const handleCellClick = async (r, c) => {
    if (gameOver || isAiThinking || board[r][c] !== "") return;
    
    // Process Human Move
    const newBoard = [...board];
    newBoard[r] = [...board[r]];
    newBoard[r][c] = HUMAN_PLAYER;
    setBoard(newBoard);
    
    // Check if human won or draw
    if (checkEndGame(newBoard, HUMAN_PLAYER)) return;
    
    // Trigger AI Move
    setIsAiThinking(true);
    setLogMessage("AI (Alpha-Beta) is thinking...");
    
    try {
      const payload = {
        session_id: sessionInfo?.id,
        board: newBoard,
        player: AI_PLAYER
      };
      
      const res = await axios.post(`${API_BASE}/play-move`, payload);
      const data = res.data;
      
      onGameStats(data.stats);
      onTreeUpdate(data.decision_tree);
      
      if (data.best_move) {
        const [ar, ac] = data.best_move;
        const aiBoard = [...newBoard];
        aiBoard[ar] = [...newBoard[ar]];
        aiBoard[ar][ac] = AI_PLAYER;
        
        setBoard(aiBoard);
        setLogMessage(data.explanation || "AI made a move");
        
        checkEndGame(aiBoard, AI_PLAYER);
      } else {
        // Draw handled by checkEndGame but fallback
        setGameOver(true);
        setLogMessage("Game Over - Draw!");
      }
      
    } catch (err) {
      console.error(err);
      setLogMessage("Error connecting to backend for AI move.");
    } finally {
      setIsAiThinking(false);
    }
  };

  const checkEndGame = (currentBoard, lastPlayer) => {
    // Check win
    const lines = [
      ...currentBoard, // Rows
      [currentBoard[0][0], currentBoard[1][0], currentBoard[2][0]], // Cols
      [currentBoard[0][1], currentBoard[1][1], currentBoard[2][1]],
      [currentBoard[0][2], currentBoard[1][2], currentBoard[2][2]],
      [currentBoard[0][0], currentBoard[1][1], currentBoard[2][2]], // Diagonals
      [currentBoard[0][2], currentBoard[1][1], currentBoard[2][0]]
    ];
    
    for (let line of lines) {
      if (line.every(cell => cell === lastPlayer)) {
        setWinner(lastPlayer);
        setGameOver(true);
        setLogMessage(`Game Over! ${lastPlayer === HUMAN_PLAYER ? 'You Win!' : 'AI Wins!'}`);
        return true;
      }
    }
    
    // Check draw
    if (currentBoard.every(row => row.every(cell => cell !== ""))) {
      setWinner("Draw");
      setGameOver(true);
      setLogMessage("Game Over - It's a Draw!");
      return true;
    }
    
    return false;
  };

  return (
    <div className="flex flex-col lg:flex-row gap-8 w-full max-w-7xl mx-auto items-start p-6">
      
      {/* Sidebar Controls */}
      <div className="flex flex-col gap-6 w-full lg:w-80 glass-panel p-8 rounded-3xl shrink-0">
        <div>
          <h2 className="text-2xl font-black bg-gradient-to-r from-rose-400 to-orange-500 bg-clip-text text-transparent tracking-tight">
            Tic-Tac-Toe AI
          </h2>
          <p className="text-xs text-slate-400 font-medium mt-1 uppercase tracking-widest">Game Theory Engine</p>
        </div>
        
        <div className="text-slate-300 text-sm leading-relaxed space-y-4">
          <p className="p-3 bg-white/5 border border-white/10 rounded-xl">
            You play as <span className="text-indigo-400 font-black text-lg">X</span>.
          </p>
          <p className="p-3 bg-white/5 border border-white/10 rounded-xl">
            Nexus plays as <span className="text-rose-400 font-black text-lg">O</span> using <span className="text-white font-bold">Minimax</span> with <span className="text-rose-300 font-semibold cursor-help border-b border-rose-300/30 border-dashed" title="Pruning removes branches of the decision tree that cannot possibly influence the final decision, drastically speeding up the search.">Alpha-Beta Pruning</span>.
          </p>
          <p className="text-xs text-slate-500 italic px-2">
            It explores future game states by building a decision tree, pruning suboptimal paths. Try to win! (Spoiler: You can't)
          </p>
        </div>

        <button 
          onClick={resetGame}
          className="flex items-center justify-center gap-2 w-full py-3.5 mt-4 bg-transparent hover:bg-white/5 border border-white/10 hover:border-white/20 text-white font-bold rounded-xl transition-all shadow-lg hover:-translate-y-0.5 cursor-pointer text-sm"
        >
          <RefreshCw size={16} />
          Restart Game
        </button>
        
        <div className="mt-2 p-5 border border-rose-500/20 bg-rose-500/5 rounded-2xl backdrop-blur-md shadow-inner">
          <div className="text-[10px] text-rose-300/80 uppercase font-black tracking-[0.2em] mb-3">Sesssion Status</div>
          <div className="text-sm font-semibold">
            {gameOver ? (
              winner === "Draw" ? <span className="text-slate-400 flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-slate-400" /> Match Drawn</span> :
              winner === HUMAN_PLAYER ? <span className="text-indigo-400 flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse" /> You won! 😮 (Bug spotted?)</span> :
              <span className="text-rose-400 flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.8)]" /> Nexus wins! Flawless victory.</span>
            ) : isAiThinking ? (
              <span className="text-rose-400 animate-pulse flex items-center gap-2 font-bold"><PlayCircle size={16} className="animate-spin text-rose-500" /> Nexus is thinking...</span>
            ) : (
              <span className="text-indigo-300 flex items-center gap-2 font-medium"><div className="w-2 h-2 rounded-full bg-indigo-400 shadow-[0_0_10px_rgba(129,140,248,0.8)] animate-pulse" /> Your turn to play</span>
            )}
          </div>
        </div>
      </div>

      {/* Game Board */}
      <div className="flex-1 flex flex-col items-center justify-center min-h-[500px] w-full relative">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[120%] h-[120%] bg-rose-500/5 blur-[120px] rounded-full pointer-events-none" />
        
        <div className="p-8 md:p-12 glass-panel rounded-[2rem] relative overflow-hidden group">
          
          <div className="grid grid-cols-3 gap-3 md:gap-5 relative z-10 w-full max-w-lg mx-auto">
            {board.map((row, r) => (
              row.map((cell, c) => (
                <div 
                  key={`${r}-${c}`}
                  onClick={() => handleCellClick(r, c)}
                  className={cn(
                    "game-cell",
                    cell === "" && !gameOver && !isAiThinking 
                      ? "hover:scale-105 hover:bg-white/10 hover:border-indigo-500/30" 
                      : "cursor-default"
                  )}
                >
                  {cell === "X" && <span className="x-mark">X</span>}
                  {cell === "O" && <span className="o-mark">O</span>}
                </div>
              ))
            ))}
          </div>
          
          {/* Overlay when AI thinking */}
          {isAiThinking && (
            <div className="absolute inset-0 z-20 bg-[#030712]/40 backdrop-blur-[4px] rounded-[2rem] flex items-center justify-center pointer-events-none transition-all duration-300">
              <div className="w-16 h-16 border-4 border-rose-500/20 border-t-rose-500 rounded-full animate-[spin_0.8s_linear_infinite]" />
            </div>
          )}
        </div>
      </div>
    
    </div>
  );
}
