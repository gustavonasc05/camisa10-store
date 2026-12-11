"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useStore } from "../context/StoreContext";
import { apiCall, brl, urlProduto, zapUrl } from "../lib/format";

interface ChatMsg {
  role: "user" | "assistant";
  content: string;
}

export function SupportDock() {
  const { catalog, status, chatOpen, setChatOpen, getProduct } = useStore();
  const [msgs, setMsgs] = useState<ChatMsg[]>([
    {
      role: "assistant",
      content: "Oi! Sou o assistente virtual da loja. Posso ajudar com tamanhos, preços, frete, pagamento e trocas.",
    },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);

  const enviar = async (texto: string) => {
    const t = texto.trim().slice(0, 600);
    if (!t || busy) return;
    setInput("");
    const nextHist: ChatMsg[] = [...msgs, { role: "user", content: t }];
    setMsgs(nextHist);
    setBusy(true);
    try {
      const r = await apiCall<{ resposta: string }>("/api/chat", {
        mensagens: nextHist.filter((_, idx) => idx > 0).slice(-12),
      });
      setMsgs((prev) => [...prev, { role: "assistant", content: r.resposta }]);
    } catch (e: any) {
      setMsgs((prev) => [...prev, { role: "assistant", content: e.message }]);
    } finally {
      setBusy(false);
    }
  };

  const renderBotText = (texto: string) => {
    const partes = texto.split(/(\{\{p:\d+\}\})/g);
    return partes.map((parte, i) => {
      const m = parte.match(/^\{\{p:(\d+)\}\}$/);
      if (m) {
        const p = getProduct(Number(m[1]));
        if (!p) return null;
        return (
          <Link key={i} className="ver" href={urlProduto(p)} onClick={() => setChatOpen(false)}>
            Ver {p.n} ({p.k}) — {brl(p.p)}
          </Link>
        );
      }
      return <span key={i}>{parte.replace(/\*\*/g, "")}</span>;
    });
  };

  return (
    <>
      <div className="float-dock" aria-label="Atendimento rápido">
        {status.assistente && !chatOpen && (
          <button id="chatbtn" type="button" aria-haspopup="dialog" onClick={() => setChatOpen(true)}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            <span>Assistente</span>
          </button>
        )}
        <a
          id="fab"
          href={zapUrl(catalog.loja.whatsapp, "Olá! Vim pelo site e quero saber mais sobre as camisas.")}
          target="_blank"
          rel="noopener noreferrer"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
          </svg>
          <span>WhatsApp</span>
        </a>
      </div>

      {chatOpen && (
        <section id="chat" role="dialog" aria-label="Assistente virtual da loja">
          <header>
            <b>ASSISTENTE DA LOJA</b>
            <button type="button" aria-label="Fechar assistente" onClick={() => setChatOpen(false)}>×</button>
          </header>
          <div id="chatlog" role="log" aria-live="polite">
            {msgs.map((m, idx) => (
              <div key={idx} className={`bolha ${m.role === "user" ? "u" : "a"}`} style={{ whiteSpace: "pre-line" }}>
                {m.role === "assistant" ? renderBotText(m.content) : m.content}
              </div>
            ))}
            {busy && <div className="bolha a">Digitando…</div>}
          </div>
          <form
            id="chatform"
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              enviar(input);
            }}
          >
            <input
              type="text"
              maxLength={600}
              placeholder="Digite sua dúvida"
              aria-label="Mensagem para o assistente"
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button type="submit" disabled={busy}>Enviar</button>
          </form>
        </section>
      )}
    </>
  );
}
