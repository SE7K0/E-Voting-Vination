"use client";

import React, { useEffect, useRef, useState } from "react";
import { Bot, Loader2, Send, Sparkles, Trash2, User } from "lucide-react";
import type { ChatMessage } from "@/types/monetra";
import { useToast } from "@/components/ui/ToastProvider";

interface AiAssistantViewProps {
  geminiConfigured: boolean;
}

const SUGGESTED_PROMPTS = [
  "Analisa pengeluaran terbesarku bulan ini",
  "Ada hutang atau tagihan yang dekat jatuh tempo?",
  "Bagaimana progres dana darurat & simpananku sekarang?",
  "Kasih 3 saran praktis biar lebih hemat dari dataku",
];

export function AiAssistantView({ geminiConfigured }: AiAssistantViewProps) {
  const { showToast } = useToast();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Halo! Saya Monetra AI. Saya bisa membaca ringkasan dompet, transaksi bulan ini, hutang/piutang, dana darurat, anggaran, dan jadwal kalender Anda. Silakan tanya apa saja soal keuangan Anda!",
      timestamp: new Date().toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    },
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const sendQuestion = async (text: string) => {
    const clean = text.trim();
    if (!clean || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: clean,
      timestamp: new Date().toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setSending(true);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: clean,
          history: nextHistory
            .filter((m) => m.id !== "welcome")
            .slice(-8)
            .map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menghubungi AI.");

      const aiMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        content: String(json.answer || "Maaf, saya belum mendapat jawaban."),
        timestamp: new Date().toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "Gagal menghubungi AI.";
      showToast(errMsg, "error");
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          content: `Maaf, terjadi kendala saat memproses pertanyaan: ${errMsg}`,
          timestamp: new Date().toLocaleTimeString("id-ID", {
            hour: "2-digit",
            minute: "2-digit",
          }),
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  const resetChat = () => {
    setMessages([
      {
        id: "welcome",
        role: "assistant",
        content:
          "Obrolan dibersihkan. Silakan tanya apa saja seputar kondisi keuangan Anda di Monetra!",
        timestamp: new Date().toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      },
    ]);
  };

  return (
    <div className="flex flex-col h-[calc(100vh-11rem)] lg:h-[calc(100vh-7.5rem)] space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-emerald-600" />
            <span>Monetra AI Assistant</span>
          </h1>
          <p className="text-xs text-slate-500">
            Tanya langsung kondisi dompet, pengeluaran, hutang, dana darurat & saran hemat.
          </p>
        </div>
        <button
          type="button"
          onClick={resetChat}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-bold text-slate-600 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Reset</span>
        </button>
      </div>

      {!geminiConfigured && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
          <strong>Info:</strong> <code className="font-mono">GEMINI_API_KEY</code> belum diatur di
          environment server. Isi kunci gratis Gemini API di <code className="font-mono">.env.local</code>{" "}
          (lihat <code className="font-mono">PANDUAN_DEPLOY.md</code>) agar AI aktif.
        </div>
      )}

      {/* Chat Messages Area */}
      <div className="flex-1 overflow-y-auto rounded-2xl bg-white border border-slate-200/80 p-4 space-y-3.5 shadow-xs">
        {messages.map((msg) => {
          const isUser = msg.role === "user";
          return (
            <div
              key={msg.id}
              className={`flex items-start gap-2.5 ${isUser ? "flex-row-reverse" : ""}`}
            >
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                  isUser
                    ? "bg-slate-900 text-white"
                    : "bg-emerald-100 text-emerald-700"
                }`}
              >
                {isUser ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
              </div>
              <div
                className={`max-w-[84%] sm:max-w-[75%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
                  isUser
                    ? "bg-emerald-600 text-white rounded-tr-sm"
                    : "bg-slate-50 border border-slate-200/70 text-slate-800 rounded-tl-sm"
                }`}
              >
                {msg.content}
                <div
                  className={`mt-1 text-[10px] ${
                    isUser ? "text-emerald-100 text-right" : "text-slate-400"
                  }`}
                >
                  {msg.timestamp}
                </div>
              </div>
            </div>
          );
        })}

        {sending && (
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <Loader2 className="w-4 h-4 animate-spin" />
            </div>
            <div className="rounded-2xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs text-slate-500">
              Sedang menganalisis data keuangan Anda...
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Quick Prompts */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {SUGGESTED_PROMPTS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={sending}
            onClick={() => void sendQuestion(q)}
            className="shrink-0 rounded-full bg-white hover:bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-1.5 text-[11px] font-semibold cursor-pointer"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Input Form */}
      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Tanya Monetra AI... (misal: Pengeluaranku bulan ini aman nggak?)"
          className="flex-1 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs sm:text-sm text-slate-900 shadow-xs focus:border-emerald-500"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-4 py-3 text-xs sm:text-sm font-bold shadow-sm cursor-pointer"
          aria-label="Kirim pertanyaan"
        >
          <Send className="w-4 h-4" />
          <span className="hidden sm:inline">Kirim</span>
        </button>
      </form>
    </div>
  );
}
