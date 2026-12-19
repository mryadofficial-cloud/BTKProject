"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./FloatingAssistant.module.css";

type Message = {
  role: "user" | "assistant";
  content: string;
};

const WELCOME_MESSAGE: Message = {
  role: "assistant",
  content:
    "Merhaba! Görevlerin, planlaman veya kitaplık/okuma soruların için buradayım. Nasıl yardımcı olabilirim?",
};

const QUICK_PROMPTS = [
  "Kısa ve akıcı bir kitap öner",
  "Günlük çalışma planı oluştur",
  "Bir görevi alt adımlara böl",
];

export default function FloatingAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([WELCOME_MESSAGE]);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, isOpen]);

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const updated: Message[] = [
      ...messages,
      { role: "user", content: trimmed },
    ];

    // Boş asistan balonu ekleyip gelen parçaları canlı içine yaz
    setMessages([...updated, { role: "assistant", content: "" }]);
    setInput("");
    setError(null);
    setLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: updated }),
      });

      if (!response.ok || !response.body) {
        const data = await response.json().catch(() => ({}));
        setError(data?.error ?? "Yanıt alınamadı.");
        setMessages(updated);
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let fullText = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        // eslint-disable-next-line react-hooks/immutability
        fullText += decoder.decode(value, { stream: true });
        setMessages((prev) => [
          ...prev.slice(0, -1),
          { role: "assistant", content: fullText },
        ]);
      }

      fullText += decoder.decode();
      setMessages((prev) => [
        ...prev.slice(0, -1),
        { role: "assistant", content: fullText },
      ]);
    } catch {
      setError("Sunucuya bağlanılamadı. Yerel sunucuyu kontrol edin.");
      setMessages(updated);
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    sendMessage(input);
  }

  function clearChat() {
    setMessages([WELCOME_MESSAGE]);
    setError(null);
  }

  return (
    <div className={styles.wrapper}>
      {isOpen && (
        <div className={styles.panel}>
          <div className={styles.header}>
            <div>
              <p className={styles.eyebrow}>Yönetim Paneli</p>
              <div className={styles.titleRow}>
                <h3 className={styles.title}>Asistan</h3>
                <span className={styles.badge}>
                  <span className={styles.badgeDot} />
                  Ollama
                </span>
              </div>
            </div>
            <div className={styles.headerActions}>
              <button type="button" onClick={clearChat} className={styles.iconBtn}>
                Temizle
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Sohbeti kapat"
                className={`${styles.iconBtn} ${styles.closeBtn}`}
              >
                ×
              </button>
            </div>
          </div>

          <div className={styles.messages}>
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`${styles.row} ${
                  msg.role === "user" ? styles.rowUser : styles.rowAssistant
                }`}
              >
                <div
                  className={`${styles.bubble} ${
                    msg.role === "user" ? styles.bubbleUser : styles.bubbleAssistant
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}

            {messages.length === 1 && !loading && (
              <div className={styles.prompts}>
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendMessage(prompt)}
                    className={styles.promptChip}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            {loading && (
              <div className={`${styles.row} ${styles.rowAssistant}`}>
                <div className={`${styles.bubble} ${styles.bubbleAssistant} ${styles.loading}`}>
                  Yazıyor...
                </div>
              </div>
            )}

            {error && <div className={styles.errorBox}>{error}</div>}
            <div ref={bottomRef} />
          </div>

          <form onSubmit={handleSubmit} className={styles.form}>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Sorunuzu yazın..."
              disabled={loading}
              className={styles.input}
            />
            <button type="submit" disabled={loading || !input.trim()} className={styles.sendBtn}>
              Gönder
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Asistanı aç"
        className={styles.fab}
      >
        <span className={styles.fabDot} />
        <span>{isOpen ? "Kapat" : "Asistan"}</span>
      </button>
    </div>
  );
}
