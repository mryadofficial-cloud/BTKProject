"use client";

import { FormEvent, useState, useSyncExternalStore } from "react";
import styles from "./page.module.css";

type Todo = {
  id: string;
  title: string;
  description: string;
  completed: boolean;
};

const STORAGE_KEY = "next-crud-items";
const STORAGE_EVENT = "next-crud-storage";

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(STORAGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(STORAGE_EVENT, callback);
  };
}

function getItemsSnapshot() {
  return window.localStorage.getItem(STORAGE_KEY) ?? "[]";
}

function getServerSnapshot() {
  return "[]";
}

function saveItems(items: Todo[]) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  window.dispatchEvent(new Event(STORAGE_EVENT));
}

function parseItems(snapshot: string): Todo[] {
  try {
    return JSON.parse(snapshot) as Todo[];
  } catch {
    return [];
  }
}

export default function Home() {
  const snapshot = useSyncExternalStore(subscribe, getItemsSnapshot, getServerSnapshot);
  const items = parseItems(snapshot);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [chatMessage, setChatMessage] = useState("");
  const [chatReply, setChatReply] = useState("");
  const [chatError, setChatError] = useState("");
  const [isChatLoading, setIsChatLoading] = useState(false);

  function resetForm() {
    setTitle("");
    setDescription("");
    setEditingId(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanTitle = title.trim();
    const cleanDescription = description.trim();
    if (!cleanTitle) return;

    if (editingId) {
      saveItems(
        items.map((item) =>
          item.id === editingId
            ? { ...item, title: cleanTitle, description: cleanDescription }
            : item,
        ),
      );
    } else {
      saveItems([
        ...items,
        {
          id: crypto.randomUUID(),
          title: cleanTitle,
          description: cleanDescription,
          completed: false,
        },
      ]);
    }
    resetForm();
  }

  function startEditing(item: Todo) {
    setEditingId(item.id);
    setTitle(item.title);
    setDescription(item.description);
  }

  function removeItem(id: string) {
    if (window.confirm("Bu kaydı silmek istediğinize emin misiniz?")) {
      saveItems(items.filter((item) => item.id !== id));
      if (editingId === id) resetForm();
    }
  }

  function toggleCompleted(id: string) {
    saveItems(
      items.map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item,
      ),
    );
  }

  async function sendChatMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = chatMessage.trim();
    if (!message) return;

    setIsChatLoading(true);
    setChatError("");
    setChatReply("");

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [{ role: "user", content: message }],
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        setChatError(data.error ?? "Mesaj gönderilemedi.");
        return;
      }

      if (!response.body) {
        setChatError("Sunucudan yanıt alınamadı.");
        return;
      }

      setChatReply(await response.text());
    } catch {
      setChatError("Mesaj gönderilirken bir hata oluştu.");
    } finally {
      setIsChatLoading(false);
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <header className={styles.header}>
          <div>
            <p className={styles.eyebrow}>YÖNETİM PANELİ</p>
            <h1>Görevler</h1>
          </div>
          <span className={styles.count}>{items.length} kayıt</span>
        </header>

        <section className={styles.formCard} aria-labelledby="form-title">
          <h2 id="form-title">{editingId ? "Kaydı düzenle" : "Yeni kayıt"}</h2>
          <form onSubmit={handleSubmit} className={styles.form}>
            <label>
              Başlık
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Örn. Haftalık rapor"
                required
              />
            </label>
            <label>
              Açıklama
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Kısa bir açıklama ekleyin"
                rows={3}
              />
            </label>
            <div className={styles.formActions}>
              {editingId && (
                <button type="button" className={styles.secondaryButton} onClick={resetForm}>
                  Vazgeç
                </button>
              )}
              <button type="submit" className={styles.primaryButton}>
                {editingId ? "Güncelle" : "Ekle"}
              </button>
            </div>
          </form>
        </section>

        <section className={styles.chatCard} aria-labelledby="chat-title">
          <h2 id="chat-title">Chat</h2>
          <form onSubmit={sendChatMessage} className={styles.chatForm}>
            <input
              value={chatMessage}
              onChange={(event) => setChatMessage(event.target.value)}
              placeholder="Mesajınızı yazın"
              aria-label="Chat mesajı"
              required
            />
            <button type="submit" disabled={isChatLoading}>
              {isChatLoading ? "Gönderiliyor..." : "Gönder"}
            </button>
          </form>
          {chatError && <p className={styles.chatError}>{chatError}</p>}
          {chatReply && <p className={styles.chatReply}>{chatReply}</p>}
        </section>

        <section className={styles.list} aria-live="polite">
          {items.length === 0 ? (
            <div className={styles.empty}>
              <strong>Henüz kayıt yok</strong>
              <span>Yeni bir görev ekleyerek başlayın.</span>
            </div>
          ) : (
            items.map((item) => (
              <article className={`${styles.item} ${item.completed ? styles.completed : ""}`} key={item.id}>
                <button
                  type="button"
                  className={styles.check}
                  onClick={() => toggleCompleted(item.id)}
                  aria-label={item.completed ? "Görevi tamamlanmadı olarak işaretle" : "Görevi tamamlandı olarak işaretle"}
                  aria-pressed={item.completed}
                >
                  {item.completed ? "✓" : ""}
                </button>
                <div className={styles.itemContent}>
                  <h3>{item.title}</h3>
                  {item.description && <p>{item.description}</p>}
                </div>
                <div className={styles.itemActions}>
                  <button type="button" onClick={() => startEditing(item)}>Düzenle</button>
                  <button type="button" className={styles.delete} onClick={() => removeItem(item.id)}>Sil</button>
                </div>
              </article>
            ))
          )}
        </section>
      </div>
    </main>
  );
}
