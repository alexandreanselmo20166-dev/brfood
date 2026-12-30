import type { Route } from "./+types/home";

export function meta(): Route.MetaDescriptors {
  return [
    { title: "Delivery em construção" },
    { name: "description", content: "Marketplace de delivery em desenvolvimento." },
  ];
}

export default function Home() {
  return (
    <main>
      <h1>Olá, mundo</h1>
      <p>A fundação do marketplace está no ar. O design chega na Fase 3.</p>
    </main>
  );
}
