"use client";

import { FormEvent, useState } from "react";

export default function LibraryChatbot() {
  const [message, setMessage] = useState("");
  const [reply, setReply] = useState("");
  const [error, setError] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanMessage = message.trim();
    if (!cleanMessage) return;

    setIsLoading(true);
    setError("");
    setReply("");

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [{ role: "user", content: cleanMessage }],
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        setError(data.error ?? "Mesaj gönderilemedi.");
        return;
      }

      if (!response.body) {
        setError("Sunucudan yanıt alınamadı.");
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let streamedReply = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        streamedReply += decoder.decode(value, { stream: true });
        setReply(streamedReply);
      }

      streamedReply += decoder.decode();
      setReply(streamedReply);
      setMessage("");
    } catch {
      setError("Mesaj gönderilirken bir hata oluştu.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div style={{ position: "fixed", right: 24, bottom: 24, zIndex: 50 }}>
      {isOpen && (
        <section
          aria-label="Kütüphane sohbet botu"
          style={{
            width: "min(360px, calc(100vw - 48px))",
            marginBottom: 12,
            padding: 18,
            border: "1px solid #dedede",
            borderRadius: 16,
            background: "#fff",
            boxShadow: "0 16px 50px rgba(0, 0, 0, 0.18)",
            color: "#171717",
          }}
        >
          <h2 style={{ marginBottom: 12, fontSize: 18 }}>Kütüphane Asistanı</h2>
          <form onSubmit={handleSubmit} style={{ display: "grid", gap: 8 }}>
            <input
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="Bir soru yazın"
              required
              style={{
                width: "100%",
                height: 42,
                padding: "0 12px",
                border: "1px solid #cfcfcf",
                borderRadius: 8,
              }}
            />
            <button
              type="submit"
              disabled={isLoading}
              style={{
                height: 40,
                border: 0,
                borderRadius: 8,
                background: "#24262d",
                color: "#fff",
                cursor: "pointer",
              }}
            >
              {isLoading ? "Gönderiliyor..." : "Gönder"}
            </button>
          </form>
          {error && <p style={{ marginTop: 12, color: "#c52f3d" }}>{error}</p>}
          {reply && (
            <p style={{ marginTop: 12, lineHeight: 1.5, whiteSpace: "pre-wrap" }}>
              {reply}
            </p>
          )}
        </section>
      )}
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        style={{
          display: "block",
          width: 56,
          height: 56,
          marginLeft: "auto",
          border: 0,
          borderRadius: "50%",
          background: "#6366f1",
          color: "#fff",
          fontSize: 22,
          cursor: "pointer",
          boxShadow: "0 8px 24px rgba(99, 102, 241, 0.35)",
        }}
      >
        {isOpen ? "×" : "?"}
      </button>
    </div>
  );
}
