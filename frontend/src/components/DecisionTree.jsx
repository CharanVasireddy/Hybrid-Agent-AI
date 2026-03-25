import React from 'react';
import clsx from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs) {
  return twMerge(clsx(inputs));
}

// Recursive component to render tree nodes
const TreeNode = ({ node }) => {
  if (!node) return null;
  
  const isPruned = node.pruned;
  const isMax = node.type === 'max';
  const isMin = node.type === 'min';
  
  return (
    <div className="flex flex-col items-center">
      {/* Node circle */}
      <div 
        className={cn(
          "relative flex items-center justify-center w-14 h-14 md:w-20 md:h-20 rounded-full border-[3px] shadow-lg mb-6 cursor-help transition-transform hover:scale-110 z-10",
          isPruned ? "bg-slate-800 border-rose-900/50 opacity-40" : 
          isMax ? "bg-emerald-950/30 border-emerald-500/50" : 
          isMin ? "bg-blue-950/30 border-blue-500/50" : 
          "bg-slate-700 border-slate-500" // terminal
        )}
        title={isPruned ? "Branch Pruned" : `Score: ${node.score}\nAlpha: ${node.alpha}\nBeta: ${node.beta}`}
      >
        <span className={cn(
          "text-sm md:text-lg font-black",
          isPruned ? "text-rose-500/50" : 
          isMax ? "text-emerald-400" : 
          isMin ? "text-blue-400" : 
          "text-slate-300"
        )}>
          {isPruned ? '✕' : node.score}
        </span>
        
        {/* Pruning badge */}
        {isPruned && (
          <div className="absolute -top-3 -right-3 bg-rose-500 text-white text-[10px] font-bold px-2 py-1 rounded-full shadow-md z-20">
            PRUNED
          </div>
        )}
      </div>

      {/* Children container */}
      {node.children && node.children.length > 0 && (
        <div className="relative flex gap-4 md:gap-8 pt-6 border-t-[3px] border-slate-700/30 text-center">
          {/* Connector line up to parent */}
          <div className="absolute -top-6 left-1/2 w-[3px] h-6 bg-slate-700/30 -translate-x-1/2" />
          
          {node.children.map((child, idx) => (
            <div key={idx} className="relative pt-6 flex-1 flex flex-col items-center min-w-[48px] md:min-w-[72px]">
              {/* Connector line to child */}
              <div className="absolute top-0 left-1/2 w-[3px] h-6 bg-slate-700/30 -translate-x-1/2" />
              <TreeNode node={child} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default function DecisionTree({ treeData, stats }) {
  if (!treeData) {
    return (
      <div className="flex flex-col items-center justify-center h-48 bg-slate-800/20 border border-slate-700/50 rounded-2xl w-full p-6 text-center text-slate-500 italic">
        <p>Make a move in the game to see Alpha-Beta pruning in action.</p>
        <p className="text-xs mt-2">The AI's decision tree will appear here.</p>
      </div>
    );
  }

  return (
    <div className="bg-slate-900 border border-slate-700/50 rounded-2xl p-6 shadow-xl overflow-hidden flex flex-col w-full h-full max-h-[400px]">
      
      {/* Header and Legend */}
      <div className="flex flex-wrap items-center justify-between mb-6 pb-4 border-b border-slate-800 gap-4">
        <div>
          <h3 className="text-lg font-bold bg-gradient-to-r from-purple-400 to-rose-400 bg-clip-text text-transparent">
            Alpha-Beta Search Tree
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Visualizing Minimax game state exploration.
          </p>
        </div>
        
        {/* Legend */}
        <div className="flex gap-4 text-xs font-medium bg-slate-950/50 p-2 rounded-lg border border-slate-800">
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-full bg-emerald-950/50 border border-emerald-500/50"></div>
            <span className="text-emerald-400">Max (AI)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-full bg-blue-950/50 border border-blue-500/50"></div>
            <span className="text-blue-400">Min (Human)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-full bg-slate-800 border border-rose-900/50 relative">
              <div className="absolute inset-0 m-auto w-2 h-[1px] bg-rose-500/50 rotate-45 transform origin-center"></div>
              <div className="absolute inset-0 m-auto w-2 h-[1px] bg-rose-500/50 -rotate-45 transform origin-center"></div>
            </div>
            <span className="text-slate-500">Pruned</span>
          </div>
        </div>
      </div>

      {/* Scrollable Tree Container */}
      <div className="overflow-auto flex-1 custom-scrollbar">
        <div className="min-w-fit px-8 pb-8 flex justify-center">
          <TreeNode node={treeData} />
        </div>
      </div>
      
      {/* Bottom Stats Footer */}
      {stats && (
        <div className="mt-4 pt-4 border-t border-slate-800 flex justify-between items-center text-xs">
          <div className="flex gap-4">
            <span className="text-slate-400">Nodes Evaluated: <strong className="text-slate-200">{stats.nodes_evaluated}</strong></span>
            <span className="text-rose-400">Nodes Pruned: <strong>{stats.nodes_pruned}</strong></span>
          </div>
          <span className="text-slate-500">{stats.time_ms} ms</span>
        </div>
      )}
    </div>
  );
}
