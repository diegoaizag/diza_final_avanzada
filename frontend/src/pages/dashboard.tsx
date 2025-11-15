import { useEffect, useState } from "react";

const API = process.env.NEXT_PUBLIC_API ?? "http://localhost:8080";
async function fx(path: string, init?: RequestInit) {
  const token = localStorage.getItem("token") ?? "";
  const r = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(init?.headers || {}),
    },
  });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

export default function Dashboard() {
  const [items, setItems] = useState<any[]>([]);
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");

  const load = () =>
    fx("/api/missions").then(setItems).catch(console.error);

  // <<< FIX: no pasar la promesa directo >>>
  useEffect(() => {
    void load(); // o simplemente load();
  }, []);

  const create = async () => {
    await fx("/api/missions", {
      method: "POST",
      body: JSON.stringify({ title, description: desc }),
    });
    setTitle("");
    setDesc("");
    void load();
  };

  return (
    <>
      <h2>Misiones</h2>
      <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
        <input placeholder="Título" value={title} onChange={(e) => setTitle(e.target.value)} />
        <input placeholder="Descripción" value={desc} onChange={(e) => setDesc(e.target.value)} />
        <button onClick={create}>Crear</button>
      </div>
      <ul>
        {items.map((m) => (
          <li key={m.id ?? m.ID}>
            <b>{m.title ?? m.Title}</b> — {m.description ?? m.Description} [{m.status ?? m.Status}]
          </li>
        ))}
      </ul>
    </>
  );
}