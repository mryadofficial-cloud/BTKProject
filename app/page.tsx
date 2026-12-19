"use client";

import { FormEvent, useState, useSyncExternalStore } from "react";
import styles from "./page.module.css";
import CategoryFilter, { type Category } from "./components/CategoryFilter";

type Task = {
  id: string;
  title: string;
  description: string;
  completed: boolean;
  category?: Exclude<Category, "Tümü">;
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

function saveItems(items: Task[]) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  window.dispatchEvent(new Event(STORAGE_EVENT));
}

function parseItems(snapshot: string): Task[] {
  try {
    return JSON.parse(snapshot) as Task[];
  } catch {
    return [];
  }
}

export default function Home() {
  const snapshot = useSyncExternalStore(subscribe, getItemsSnapshot, getServerSnapshot);
  const tasks = parseItems(snapshot);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<Category>("Tümü");
  const [newCategory, setNewCategory] =
    useState<Exclude<Category, "Tümü">>("Kitap");

  const categoryCounts: Partial<Record<Category, number>> = {
    Tümü: tasks.length,
    Kitap: tasks.filter((task) => task.category === "Kitap").length,
    Ders: tasks.filter((task) => task.category === "Ders").length,
    İş: tasks.filter((task) => task.category === "İş").length,
    Kişisel: tasks.filter((task) => task.category === "Kişisel").length,
  };

  const filteredTasks =
    selectedCategory === "Tümü"
      ? tasks
      : tasks.filter((task) => task.category === selectedCategory);

  function resetForm() {
    setTitle("");
    setDescription("");
    setEditingId(null);
    setNewCategory("Kitap");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanTitle = title.trim();
    const cleanDescription = description.trim();
    if (!cleanTitle) return;

    if (editingId) {
      saveItems(
        tasks.map((item) =>
          item.id === editingId
            ? {
                ...item,
                title: cleanTitle,
                description: cleanDescription,
                category: newCategory,
              }
            : item,
        ),
      );
    } else {
      saveItems([
        ...tasks,
        {
          id: crypto.randomUUID(),
          title: cleanTitle,
          description: cleanDescription,
          completed: false,
          category: newCategory,
        },
      ]);
    }
    resetForm();
  }

  function startEditing(item: Task) {
    setEditingId(item.id);
    setTitle(item.title);
    setDescription(item.description);
    setNewCategory(item.category ?? "Kitap");
  }

  function removeItem(id: string) {
    if (window.confirm("Bu kaydı silmek istediğinize emin misiniz?")) {
      saveItems(tasks.filter((item) => item.id !== id));
      if (editingId === id) resetForm();
    }
  }

  function toggleCompleted(id: string) {
    saveItems(
      tasks.map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item,
      ),
    );
  }

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <header className={styles.header}>
          <div>
            <p className={styles.eyebrow}>YÖNETİM PANELİ</p>
            <h1>Görevler</h1>
          </div>
          <span className={styles.count}>{tasks.length} kayıt</span>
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
            <label>
              Kategori
              <select
                value={newCategory}
                onChange={(event) =>
                  setNewCategory(
                    event.target.value as Exclude<Category, "Tümü">,
                  )
                }
              >
                <option value="Kitap">Kitap</option>
                <option value="Ders">Ders</option>
                <option value="İş">İş</option>
                <option value="Kişisel">Kişisel</option>
              </select>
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

        <CategoryFilter
          selected={selectedCategory}
          onSelect={setSelectedCategory}
          counts={categoryCounts}
        />

        <section className={styles.list} aria-live="polite">
          {filteredTasks.length === 0 ? (
            <div className={styles.empty}>
              <strong>Bu kategoride kayıt yok</strong>
              <span>Yeni bir görev ekleyerek başlayın.</span>
            </div>
          ) : (
            filteredTasks.map((item) => (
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
                  {item.category && <p>{item.category}</p>}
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
