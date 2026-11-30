'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Sparkles, Send, ArrowRight, ShieldCheck } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { ServiceListing } from '@/types';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

interface MessageItem {
  role: 'user' | 'assistant';
  text: string;
  results?: ServiceListing[];
}

const SAMPLE_PROMPTS = [
  'Find a hospital in Juba',
  'Airport taxi transfer',
  'Affordable hotel accommodation',
  'Plumber available today',
];

import { useAuth } from '@/context/AuthContext';

interface AiChatResponse {
  reply: string;
  matches: {
    services: ServiceListing[];
  };
}

export default function AssistantPage() {
  const { language } = useAuth();
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<MessageItem[]>([
    {
      role: 'assistant',
      text: 'Hello! I am the Juba AI Assistant (Database-Grounded RAG). Ask me for hospitals, accommodation, airport taxis, restaurants, events, jobs, or technicians in Juba. I only return real records from PostgreSQL and never fabricate businesses, prices, or emergency numbers.',
    },
  ]);

  const handleAsk = async (promptText?: string) => {
    const query = (promptText ?? input).trim();
    if (!query || loading) return;

    setMessages((prev) => [...prev, { role: 'user', text: query }]);
    setInput('');
    setLoading(true);

    try {
      const res = await apiFetch<AiChatResponse>('/ai/chat', {
        method: 'POST',
        body: JSON.stringify({ message: query, language }),
      });

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.reply,
          results: res.matches.services,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: 'Could not reach the JubaConnect AI backend right now. Please make sure the backend server is running.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-nile-700 text-white">
            <Sparkles className="h-5 w-5 text-savanna-400" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">Juba AI Assistant</h1>
            <p className="text-xs text-slate-600">
              Grounded strictly in JubaConnect&apos;s PostgreSQL directory • Zero fabricated data
            </p>
          </div>
        </div>
        <Badge variant="success">
          <ShieldCheck className="h-3.5 w-3.5" /> Database-Verified Mode
        </Badge>
      </div>

      {/* Chat Area */}
      <div className="mt-6 rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="max-h-[52vh] space-y-4 overflow-y-auto p-6">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-nile-700 text-white'
                    : 'bg-slate-100 text-slate-800'
                }`}
              >
                {msg.text}
              </div>

              {msg.results && msg.results.length > 0 && (
                <div className="mt-3 grid w-full max-w-[90%] gap-2 sm:grid-cols-2">
                  {msg.results.map((item) => (
                    <Link
                      key={item.id}
                      href={`/services/${item.slug}`}
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3 hover:border-nile-400"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-slate-900">{item.title}</p>
                        <p className="truncate text-[11px] text-slate-500">
                          {item.category.name} • {item.location?.neighbourhood?.name || 'Juba'}
                        </p>
                      </div>
                      <ArrowRight className="ml-2 h-4 w-4 shrink-0 text-nile-700" />
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ))}
          {loading && <p className="text-xs text-slate-500">Searching JubaConnect database...</p>}
        </div>

        {/* Sample Prompts */}
        <div className="flex flex-wrap gap-2 border-t border-slate-100 px-6 py-3">
          {SAMPLE_PROMPTS.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => handleAsk(sample)}
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 hover:border-nile-300 hover:bg-nile-50"
            >
              {sample}
            </button>
          ))}
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAsk();
          }}
          className="flex gap-2 border-t border-slate-200 p-4"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask Juba AI Assistant (e.g., Find a hospital or airport taxi)..."
            className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:border-nile-500 focus:outline-none"
          />
          <Button type="submit" disabled={loading || !input.trim()}>
            <Send className="h-4 w-4" /> Ask
          </Button>
        </form>
      </div>
    </div>
  );
}
