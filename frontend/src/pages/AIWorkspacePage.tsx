import { useState } from 'react';
import {
  Send,
  Sparkles,
  Loader2,
  ExternalLink,
  ShieldCheck,
  Cpu,
  RotateCcw,
  ArrowUpRight,
  CheckCircle2,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { AgentExecutionTimeline, RichBriefing, StatusBadge } from '../components/shared/Common';
import { useQueryClient } from '@tanstack/react-query';

const SUGGESTED_QUERIES = [
  {
    tag: 'SOURCING • LIVE WEB',
    label: 'Pakistan Supplier Intelligence',
    query: 'Find the best suppliers for 5kW hybrid solar inverters in Pakistan and compare prices, specifications and credibility.',
  },
  {
    tag: 'INVENTORY • EXCEPTION',
    label: 'Order ORD-2026-1042 Stockout',
    query: 'Identify inventory shortages across open orders, especially where 100 units were ordered against 75 available.',
  },
  {
    tag: 'FINANCE • RECONCILIATION',
    label: 'Rs. 80,000 Ambiguous Payment',
    query: 'Reconcile the Rs. 80,000 ambiguous payment against outstanding invoices and recommend next steps.',
  },
  {
    tag: 'EXECUTIVE • ANALYTICS',
    label: 'Full Business Performance Brief',
    query: 'Analyse our current business performance, top customers, and critical operational risks.',
  },
];

interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
  meta?: any;
}

export function AIWorkspacePage() {
  const [input, setInput] = useState('');
  const [conversationId, setConversationId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const qc = useQueryClient();

  const submitMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    setError(null);
    setMessages((prev) => [...prev, { role: 'user', content: trimmed }]);
    setInput('');
    setLoading(true);
    try {
      const res = await api.sendChat(trimmed, conversationId);
      setConversationId(res.conversation_id);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.answer,
          meta: res,
        },
      ]);
      qc.invalidateQueries({ queryKey: ['agent-runs'] });
      qc.invalidateQueries({ queryKey: ['research-reports'] });
    } catch (err: any) {
      setError(err.message || 'Failed to execute multi-agent request');
    } finally {
      setLoading(false);
    }
  };

  const resetSession = () => {
    setMessages([]);
    setConversationId(undefined);
    setError(null);
  };

  return (
    <div className="flex flex-col h-[calc(100vh-7rem)] max-w-4xl mx-auto">
      {/* Header */}
      <div className="mb-5 pb-4 border-b border-white/[0.06] flex items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-widest text-zinc-500">
            Universal Multi-Agent Orchestrator
          </p>
          <h1 className="text-2xl font-semibold text-white tracking-tight mt-0.5 flex items-center gap-2">
            AI Intelligence Workspace
          </h1>
        </div>
        {messages.length > 0 && (
          <button
            onClick={resetSession}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs text-zinc-300 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            New Session
          </button>
        )}
      </div>

      {/* Conversation Stream */}
      <div className="flex-1 overflow-y-auto space-y-6 pr-1 pb-4">
        {messages.length === 0 && (
          <div className="py-6 space-y-6">
            <div className="space-y-1.5">
              <h2 className="text-base font-medium text-white">What would you like to investigate?</h2>
              <p className="text-xs text-zinc-400">
                RAOSYNC automatically routes your request across internal SQL analytics, inventory rules, financial reconciliation, and live web research.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {SUGGESTED_QUERIES.map((item) => (
                <button
                  key={item.label}
                  onClick={() => submitMessage(item.query)}
                  className="text-left p-4 rounded-xl surface-card hover:border-white/[0.16] transition-all group flex flex-col justify-between gap-2.5"
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="text-[10px] font-mono tracking-wider text-zinc-500 group-hover:text-zinc-300">
                      {item.tag}
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-zinc-600 group-hover:text-white transition-colors" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-white">{item.label}</p>
                    <p className="text-xs text-zinc-400 mt-1 leading-relaxed">{item.query}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg, idx) => (
          <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            {msg.role === 'user' ? (
              <div className="max-w-2xl bg-white/[0.08] border border-white/[0.1] rounded-2xl px-4 py-3 text-sm text-white">
                {msg.content}
              </div>
            ) : (
              <div className="w-full surface-card rounded-2xl p-6 space-y-5">
                {/* Briefing Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 border-b border-white/[0.06]">
                  <div className="flex items-center gap-2.5">
                    <div className="w-6 h-6 rounded-md bg-white text-zinc-950 flex items-center justify-center">
                      <Cpu className="w-3.5 h-3.5" />
                    </div>
                    <span className="text-xs font-semibold text-white">RAOSYNC Briefing</span>
                    {msg.meta?.intent && <StatusBadge status={msg.meta.intent} />}
                  </div>
                  <div className="flex items-center gap-2.5 text-[11px] font-mono text-zinc-500 tabular-nums">
                    <span>{msg.meta?.provider_used}</span>
                    <span>•</span>
                    <span>{msg.meta?.duration_ms}ms</span>
                  </div>
                </div>

                {/* Rich Formatted Response */}
                <RichBriefing content={msg.content} />

                {/* Recommended Action Bar */}
                {msg.meta?.recommendations?.length > 0 && (
                  <div className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.07] space-y-2.5">
                    <p className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      Recommended Next Steps (Approval Required)
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Link
                        to="/actions"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white text-zinc-950 hover:bg-zinc-200 text-xs font-medium transition-colors"
                      >
                        Review in Approvals <ArrowUpRight className="w-3.5 h-3.5" />
                      </Link>
                      {msg.meta?.research_report_id && (
                        <Link
                          to="/research"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.08] text-zinc-200 text-xs font-medium transition-colors"
                        >
                          Open Research Report <ArrowUpRight className="w-3.5 h-3.5" />
                        </Link>
                      )}
                    </div>
                  </div>
                )}

                {/* Supporting Evidence */}
                {msg.meta?.evidence?.length > 0 && (
                  <div className="space-y-2.5 pt-1">
                    <p className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                      Verified Evidence & Sources ({msg.meta.evidence.length})
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {msg.meta.evidence.map((ev: any, i: number) => (
                        <div key={i} className="p-3.5 rounded-xl bg-[#09090B] border border-white/[0.06] space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-medium text-zinc-100">{ev.title}</span>
                            <StatusBadge status={ev.verification_label} />
                          </div>
                          <p className="text-xs text-zinc-400 line-clamp-2 leading-relaxed">{ev.detail}</p>
                          {ev.url && (
                            <a
                              href={ev.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-400 hover:underline pt-0.5"
                            >
                              {ev.domain || 'Open Source'} <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Execution Trace */}
                {msg.meta?.events?.length > 0 && (
                  <details className="pt-1 border-t border-white/[0.06]">
                    <summary className="text-xs font-medium text-zinc-400 hover:text-white cursor-pointer pt-2 transition-colors">
                      Inspect Multi-Agent Execution Trace ({msg.meta.events.length} stages)
                    </summary>
                    <div className="mt-3">
                      <AgentExecutionTimeline events={msg.meta.events} />
                    </div>
                  </details>
                )}
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-3 p-4 rounded-xl surface-card text-xs text-zinc-300">
            <Loader2 className="w-4 h-4 animate-spin text-white" />
            <span>Orchestrating specialist agents, executing SQL calculations & verifying evidence...</span>
          </div>
        )}

        {error && (
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300">
            {error}
          </div>
        )}
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitMessage(input);
        }}
        className="mt-2 flex items-center gap-2 surface-elevated rounded-xl p-2 focus-within:border-white/[0.2]"
      >
        <Sparkles className="w-4 h-4 text-zinc-500 ml-2 shrink-0" />
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask RAOSYNC to analyse operations, research suppliers, detect shortages, or reconcile payments..."
          className="flex-1 bg-transparent px-2 py-2 text-sm text-white placeholder-zinc-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="px-4 py-2 rounded-lg bg-white hover:bg-zinc-200 disabled:opacity-30 text-zinc-950 text-xs font-semibold flex items-center gap-1.5 transition-colors"
        >
          <Send className="w-3.5 h-3.5" />
          Run
        </button>
      </form>
    </div>
  );
}
