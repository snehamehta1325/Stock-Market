import React, { useState, useRef, useEffect } from 'react';
import { Send, Sparkles, MessageSquare, ArrowRight, RefreshCw, User, Cpu } from 'lucide-react';
import { ChatMessage, StockDataPoint } from '../types';
import { STATIC_DEMO } from '../demo';
import { localResearchReply, researchContext } from '../../research';

interface AIAdvisorPanelProps {
  stocks: StockDataPoint[];
  id?: string;
}

export default function AIAdvisorPanel({ stocks, id }: AIAdvisorPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'model',
      text: 'Explore the supplied stock snapshot, sector comparisons, and financial metric definitions. AI commentary is optional; no live market feed or investment recommendations.',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const recommendations = [
    "What does Sharpe ratio measure?",
    "Compare reported sector returns",
    "Which stocks have the highest reported return?"
  ];

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = async (customMessage?: string) => {
    const textToSend = customMessage || inputMessage;
    if (!textToSend.trim()) return;

    // Flush fields
    if (!customMessage) {
      setInputMessage('');
    }

    const newUserMessage: ChatMessage = {
      role: 'user',
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, newUserMessage]);
    setLoading(true);

    try {
      if (STATIC_DEMO) {
        setMessages(prev => [...prev, {role: "model", text: localResearchReply(textToSend, researchContext(stocks)), timestamp: new Date().toLocaleTimeString([], {hour:"2-digit", minute:"2-digit"})}]);
        return;
      }
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [...messages, newUserMessage],
          stocksContext: stocks
        })
      });

      if (!response.ok) {
        throw new Error('Server returned error status');
      }

      const data = await response.json();
      setMessages(prev => [...prev, {
        role: 'model',
        text: data.text || "Apologies, I encountered an error drafting that financial brief.",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }]);
    } catch (err) {
      setMessages(prev => [...prev, {
        role: 'model',
        text: "**System Alert**: Unable to retrieve AI commentary. Check the server and optional Gemini configuration.",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div 
      id={id || "ai-advisor-panel"}
      className="bg-[#161B22] border border-[#30363D] rounded hover:border-[#3cd070]/20 flex flex-col h-[540px] shadow-lg relative overflow-hidden font-sans"
    >
      {/* Panel header */}
      <div className="bg-[#21262D] border-b border-[#30363D] px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="size-4 text-emerald-400 animate-pulse" />
          <span className="text-xs font-mono font-bold tracking-wider text-white uppercase flex items-center gap-1">
            AI RESEARCH ASSISTANT <span className="text-[9px] bg-emerald-500/10 text-emerald-400 px-1 py-0.5 rounded border border-emerald-500/15">OPTIONAL</span>
          </span>
        </div>
        <div className="text-[10px] font-mono text-gray-500">
          Snapshot context
        </div>
      </div>

      {/* Suggestion tags */}
      <div className="px-4 py-2 bg-[#0D1117] border-b border-[#21262D] flex flex-wrap gap-1.5 overflow-x-auto select-none">
        {recommendations.map((rec) => (
          <button
            key={rec}
            disabled={loading}
            onClick={() => handleSendMessage(rec)}
            className="text-[10px] font-mono whitespace-nowrap bg-[#161B22] border border-[#30363D] hover:border-amber-400 text-gray-300 hover:text-amber-400 px-2 py-1 rounded transition-all duration-150 disabled:opacity-40"
          >
            {rec}
          </button>
        ))}
      </div>

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 scrollbar-thin bg-[#0D1117]/40">
        {messages.map((msg, idx) => (
          <div 
            key={idx} 
            className={`flex gap-2.5 max-w-[85%] ${msg.role === 'user' ? 'ml-auto flex-row-reverse' : 'mr-auto'}`}
          >
            <div className={`size-6 rounded flex items-center justify-center shrink-0 border ${
              msg.role === 'user' 
                ? 'bg-amber-400/10 border-amber-400/20 text-amber-400' 
                : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
            }`}>
              {msg.role === 'user' ? <User className="size-3.5" /> : <Cpu className="size-3.5" />}
            </div>

            <div className={`p-3 rounded text-xs leading-relaxed ${
              msg.role === 'user' 
                ? 'bg-amber-400/5 border border-amber-400/15 text-gray-100' 
                : 'bg-[#161B22] border border-[#30363D] text-gray-200 shadow-sm'
            }`}>
              <div className="whitespace-pre-wrap font-sans space-y-1">
                {msg.text}
              </div>
              <div className="text-[9px] font-mono text-gray-500 mt-1.5 text-right flex justify-between items-center bg-[#0D1117]/20 p-1 rounded-sm">
                <span className="uppercase tracking-wider">{msg.role}</span>
                <span>{msg.timestamp}</span>
              </div>
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex gap-2.5 mr-auto max-w-[80%]">
            <div className="size-6 rounded flex items-center justify-center shrink-0 border bg-emerald-500/10 border-emerald-500/20 text-emerald-400 animate-spin">
              <RefreshCw className="size-3" />
            </div>
            <div className="bg-[#161B22] border border-[#30363D] p-3 rounded text-xs text-gray-400 flex items-center gap-2">
              <span className="font-mono tracking-widest text-[10px]">ANALYSING SNAPSHOT...</span>
            </div>
          </div>
        )}
        <div ref={scrollRef} />
      </div>

      {/* Input area */}
      <div className="p-3 bg-[#161B22] border-t border-[#30363D]">
        <form 
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            placeholder="Ask about the data or a metric..."
            disabled={loading}
            className="flex-1 bg-[#0D1117] border border-[#30363D] rounded px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400/50"
          />
          <button
            type="submit"
            disabled={loading || !inputMessage.trim()}
            className="bg-amber-400 hover:bg-amber-500 disabled:bg-gray-700 disabled:text-gray-500 text-[#0D1117] p-2 rounded transition-all duration-200 shrink-0 font-semibold cursor-pointer"
          >
            <Send className="size-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
}
