"use client";

import styles from "./CategoryFilter.module.css";

export const CATEGORIES = [
  "Tümü",
  "Kitap",
  "Ders",
  "İş",
  "Kişisel",
] as const;

export type Category = (typeof CATEGORIES)[number];

type CategoryFilterProps = {
  selected: Category;
  onSelect: (category: Category) => void;
  counts?: Partial<Record<Category, number>>;
};

export default function CategoryFilter({
  selected,
  onSelect,
  counts,
}: CategoryFilterProps) {
  return (
    <section className={styles.card} aria-label="Kategori filtresi">
      <p className={styles.label}>Kategoriler</p>
      <div className={styles.chips}>
        {CATEGORIES.map((category) => {
          const isActive = selected === category;
          const count = counts?.[category];

          return (
            <button
              key={category}
              type="button"
              onClick={() => onSelect(category)}
              className={`${styles.chip} ${isActive ? styles.chipActive : ""}`}
            >
              <span>{category}</span>
              {typeof count === "number" && (
                <span className={styles.count}>{count}</span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
