"use client";

import { useState, useRef, useEffect, useTransition } from "react";
import { Send, Bot, User } from "lucide-react";
import { askChatbot } from "./actions";

type Msg = { role: "bot" | "user"; text: string };

const SUGGESTIONS = ["SIP-2026-0001", "Çalışma saatleriniz nedir?", "Nasıl teklif alabilirim?"];

export default function ChatBox({ companyName = "" }: { companyName?: string }) {
  const [messages, setMessages] = useState<Msg[]>([
    { role: "bot", text: "Merhaba! Sipariş numaranızı yazarak durum sorgulayabilirsiniz (örn. SIP-2026-0001)." },
  ]);
  const [input, setInput] = useState("");
  const [pending, startTransition] = useTransition();
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function send(text: string) {
    const q = text.trim();
    if (!q) return;
    setMessages((m) => [...m, { role: "user", text: q }]);
    setInput("");
    startTransition(async () => {
      const res = await askChatbot(q);
      setMessages((m) => [...m, { role: "bot", text: res.answer }]);
    });
  }

  return (
    <div className="flex h-[520px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50 px-4 py-3">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sky-600 text-zinc-100">
          <Bot className="h-4 w-4" />
        </span>
        <div>
          <p className="text-sm font-semibold text-slate-800">
            {companyName ? <span data-no-translate>{companyName} </span> : null}Sipariş Asistanı
          </p>
          <p className="text-xs text-emerald-600">● Çevrimiçi</p>
        </div>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.map((m, i) => (
          <div key={i} className={`flex gap-2 ${m.role === "user" ? "flex-row-reverse" : ""}`}>
            <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${m.role === "user" ? "bg-slate-200 text-slate-600" : "bg-sky-100 text-sky-600"}`}>
              {m.role === "user" ? <User className="h-3.5 w-3.5" /> : <Bot className="h-3.5 w-3.5" />}
            </span>
            <div className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${m.role === "user" ? "bg-sky-600 text-zinc-100" : "bg-slate-100 text-slate-700"}`}>
              {m.text}
            </div>
          </div>
        ))}
        {pending && <p className="pl-9 text-xs text-slate-400">yazıyor...</p>}
        <div ref={endRef} />
      </div>

      <div className="border-t border-slate-100 p-3">
        <div className="mb-2 flex flex-wrap gap-1.5">
          {SUGGESTIONS.map((s) => (
            <button key={s} onClick={() => send(s)} disabled={pending} className="rounded-full border border-slate-200 px-2.5 py-1 text-xs text-slate-500 transition hover:bg-slate-50 disabled:opacity-50">
              {s}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => { e.preventDefault(); send(input); }}
          className="flex items-center gap-2"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Mesajınızı yazın..."
            className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none transition focus:border-sky-400"
          />
          <button type="submit" disabled={pending} className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-600 text-zinc-100 transition hover:bg-sky-700 disabled:opacity-50">
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
