import { useEffect, useState } from "react";

/** Atalhos fixos no topo; destacam a seção que está sendo lida. */
export function CategoryNav({ categories }: { categories: { id: string; name: string }[] }) {
  const [current, setCurrent] = useState(categories[0]?.id);
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((e) => e.isIntersecting);
        if (visible) setCurrent(visible.target.id.slice(2));
      },
      { rootMargin: "-20% 0px -70% 0px" },
    );
    for (const c of categories) {
      const section = document.getElementById(`c-${c.id}`);
      if (section) observer.observe(section);
    }
    return () => observer.disconnect();
  }, [categories]);

  return (
    <nav className="cats" aria-label="Categorias">
      <ul className="wrap">
        {categories.map((c) => (
          <li key={c.id}>
            <a href={`#c-${c.id}`} aria-current={current === c.id ? "true" : undefined}>{c.name}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
