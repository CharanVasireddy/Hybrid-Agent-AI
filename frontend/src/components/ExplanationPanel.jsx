import React from 'react';
import { Bot, Info } from 'lucide-react';

export default function ExplanationPanel({ message, type = 'info' }) {
  if (!message) return null;

  return (
    <div className={`mt-6 p-4 rounded-xl border flex items-start gap-4 transition-all opacity-100 ${
      type === 'success' 
        ? 'bg-emerald-950/30 border-emerald-500/30' 
        : 'bg-blue-950/30 border-blue-500/30'
    } shadow-lg backdrop-blur-sm max-w-4xl mx-auto w-full`}>
      
      <div className={`p-2 rounded-lg shrink-0 ${
        type === 'success' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-blue-500/20 text-blue-400'
      }`}>
        <Bot size={24} />
      </div>

      <div className="flex-1">
        <h4 className={`text-sm tracking-wider font-bold mb-1 uppercase ${
          type === 'success' ? 'text-emerald-500' : 'text-blue-500'
        }`}>
          Agent Reasoning
        </h4>
        <p className="text-sm text-slate-300 whitespace-pre-line leading-relaxed">
          {message}
        </p>
      </div>
      
      <div className="shrink-0 p-1 text-slate-500">
        <Info size={16} />
      </div>
    </div>
  );
}
