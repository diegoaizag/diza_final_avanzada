import { useEffect, useMemo, useRef, useState } from "react";
import Head from "next/head";

type Material = { ID?: string; Name: string; Stock: number };
type Mission = { ID?: string; Title: string };
type Alchemist = {
  ID?: string;
  Name: string;
  Rank?: string;
  Skills?: string[];
  Active?: boolean;
};
type Transmutation = {
  ID?: string;
  Goal?: string;
  Status?: string;
  EstimatedCost?: number;
};

const API =
  (process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") as string) ||
  "http://localhost:8080";

type RoleValue = "SUPERVISOR" | "ALCHEMIST";

const ROLE_LABEL: Record<RoleValue, string> = {
  SUPERVISOR: "Supervisor del Consejo Alquímico",
  ALCHEMIST: "Alquimista Estatal",
};

export default function Home() {
  const [email, setEmail] = useState("supervisor@amestris.gov");
  const [password, setPassword] = useState("");
  const [registerRole, setRegisterRole] = useState<RoleValue>("ALCHEMIST");

  const [newAlchName, setNewAlchName] = useState("");
  const [newAlchSpecialty, setNewAlchSpecialty] = useState("");
  const [newAlchRank, setNewAlchRank] = useState("Alquimista Estatal de Estado");

  const [missionName, setMissionName] = useState("Misión de inspección inicial");
  const [editingMissionId, setEditingMissionId] = useState<string | null>(null);

  const [materialName, setMaterialName] = useState("Lingote de oro");
  const [materialQty, setMaterialQty] = useState<number>(10);
  const [editingMaterialId, setEditingMaterialId] = useState<string | null>(null);

  const [missions, setMissions] = useState<Mission[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [log, setLog] = useState<string[]>([]);
  const [token, setToken] = useState<string | null>(null);
  const [sseStatus, setSseStatus] = useState<"idle" | "open" | "retry">("idle");

  const [role, setRole] = useState<RoleValue | null>(null);
  const [alchemists, setAlchemists] = useState<Alchemist[]>([]);
  const [alchemistID, setAlchemistID] = useState("");
  const [transmutations, setTransmutations] = useState<Transmutation[]>([]);
  const [transMaterialID, setTransMaterialID] = useState("");
  const [transGoal, setTransGoal] = useState("");
  const [transQty, setTransQty] = useState<number>(1);

  const esRef = useRef<EventSource | null>(null);
  const retryRef = useRef<number>(0);
  const retryTimerRef = useRef<NodeJS.Timeout | null>(null);
  const unmountedRef = useRef(false);

  const isSupervisor = role === "SUPERVISOR";
  const isAlchemist = role === "ALCHEMIST";

  const cls = {
    page: "min-h-screen bg-neutral-950 text-neutral-100",
    container: "max-w-6xl mx-auto px-6",
    card: "bg-neutral-900 rounded-2xl shadow p-6",
    title: "text-3xl md:text-4xl font-extrabold tracking-tight text-white",
    h2: "text-xl font-semibold text-white",
    btnAccent:
      "inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-sm text-white hover:bg-emerald-500 active:scale-[0.99] transition",
    btnGhost:
      "inline-flex items-center gap-1 rounded-lg border border-neutral-700 px-3 py-1.5 text-sm text-neutral-200 hover:bg-neutral-800 active:scale-[0.99] transition",
    input:
      "h-10 rounded-lg border border-neutral-700 bg-neutral-800 px-3 text-sm text-neutral-100 placeholder:text-neutral-400 outline-none focus:ring-2 focus:ring-emerald-600",
  };

  const push = (m: string) =>
    setLog((L) => [`${new Date().toLocaleTimeString()} — ${m}`, ...L].slice(0, 120));

  const authHeaders = useMemo(
    (): Record<string, string> =>
      token ? { Authorization: `Bearer ${token}` } : {},
    [token]
  );

  const fetchJSON = async (path: string, init: RequestInit = {}) => {
    const baseHeaders: Record<string, string> = {
      "Content-Type": "application/json",
      ...authHeaders,
    };
    if (init.headers) Object.assign(baseHeaders, init.headers as any);
    const res = await fetch(`${API}${path}`, { ...init, headers: baseHeaders });
    return res;
  };

  useEffect(() => {
    const t =
      typeof window !== "undefined" ? localStorage.getItem("token") : null;
    if (t) {
      setToken(t);
      push("token cargado desde almacenamiento local");
      void loadMe();
      void listMissions();
      void listMaterials();
      void loadAlchemists();
      void listTransmutations();
    }
  }, []);

  useEffect(() => {
    unmountedRef.current = false;
    const connect = () => {
      if (unmountedRef.current) return;
      try {
        if (esRef.current) esRef.current.close();
        const es = new EventSource(`${API}/events`);
        esRef.current = es;
        es.onopen = () => {
          retryRef.current = 0;
          setSseStatus("open");
          push(
            "SSE conectado (canal de notificaciones del Consejo Alquímico)"
          );
        };
        es.onmessage = (e) => {
          try {
            const data = JSON.parse(e.data);
            if (data?.type) {
              push(`Evento SSE: ${data.type}`);
            } else {
              push(`SSE: ${e.data}`);
            }
          } catch {
            push(`SSE raw: ${e.data}`);
          }
        };
        es.onerror = () => {
          setSseStatus("retry");
          es.close();
          const delay = Math.min(
            30000,
            1000 * Math.pow(2, retryRef.current++)
          );
          if (!unmountedRef.current) {
            if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
            retryTimerRef.current = setTimeout(connect, delay);
          }
        };
      } catch {
        setSseStatus("retry");
        const delay = Math.min(
          30000,
          1000 * Math.pow(2, retryRef.current++)
        );
        if (!unmountedRef.current) {
          if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
          retryTimerRef.current = setTimeout(connect, delay);
        }
      }
    };
    connect();
    return () => {
      unmountedRef.current = true;
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
      if (esRef.current) esRef.current.close();
    };
  }, []);

  const loadMe = async (): Promise<RoleValue | null> => {
    const res = await fetchJSON("/api/me", { method: "GET" });
    push(`/api/me → ${res.status}`);
    if (!res.ok) {
      setRole(null);
      return null;
    }
    const data = await res.json();
    const r = (data.Role ?? data.role ?? null) as RoleValue | null;
    setRole(r);
    return r;
  };

  const register = async () => {
    const nameFromEmail =
      newAlchName.trim() ||
      (email.includes("@") ? email.split("@")[0] : email);

    const body: any = {
      email,
      password,
      role: registerRole,
      Role: registerRole,
    };

    const res = await fetchJSON("/auth/register", {
      method: "POST",
      body: JSON.stringify(body),
    });
    push(`registrar usuario (${email}, rol ${registerRole}) → ${res.status}`);

    if (!res.ok) return;

    if (role === "SUPERVISOR" && registerRole === "ALCHEMIST") {
      const alBody = {
        name: nameFromEmail,
        rank: newAlchRank || "Alquimista Estatal de Estado",
        skills: [newAlchSpecialty || "Transmutación general"],
        active: true,
      };
      const resAl = await fetchJSON("/api/alchemists", {
        method: "POST",
        body: JSON.stringify(alBody),
      });
      push(
        `crear alquimista (${nameFromEmail}, ${alBody.skills[0]}, ${alBody.rank}) → ${resAl.status}`
      );
      if (resAl.ok) {
        await loadAlchemists();
        setNewAlchName("");
        setNewAlchSpecialty("");
        setNewAlchRank("Alquimista Estatal de Estado");
      }
    }
  };

  const login = async () => {
    const res = await fetchJSON("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    push(`login → ${res.status}`);
    if (!res.ok) return;
    const data = await res.json();
    if (data?.token) {
      localStorage.setItem("token", data.token);
      setToken(data.token);
      push(
        "login correcto, token emitido por el Departamento de Alquimia Estatal"
      );

      const serverRole = await loadMe();
      if (!serverRole) {
        setRole(registerRole);
        push(
          `/api/me no disponible, usando rol seleccionado (${registerRole}) para esta sesión`
        );
      }

      await listMissions();
      await listMaterials();
      await loadAlchemists();
      await listTransmutations();
    }
  };

  const logout = () => {
    localStorage.removeItem("token");
    setToken(null);
    setRole(null);
    setAlchemists([]);
    setAlchemistID("");
    setTransmutations([]);
    setMissions([]);
    setMaterials([]);
    setLog([]);
    setEditingMissionId(null);
    setEditingMaterialId(null);
    if (esRef.current) {
      esRef.current.close();
      esRef.current = null;
    }
    setSseStatus("idle");
    if (typeof window !== "undefined") {
      window.location.reload();
    }
  };

  const listMissions = async () => {
    const res = await fetchJSON("/api/missions", { method: "GET" });
    push(`listar misiones → ${res.status}`);
    if (res.ok) setMissions(await res.json());
  };

  const createOrUpdateMission = async () => {
    if (!missionName.trim()) {
      push("título de misión requerido");
      return;
    }
    if (editingMissionId) {
      const res = await fetchJSON(`/api/missions/${editingMissionId}`, {
        method: "PUT",
        body: JSON.stringify({ title: missionName }),
      });
      push(`actualizar misión "${missionName}" → ${res.status}`);
      if (res.ok) {
        setEditingMissionId(null);
        setMissionName("");
        await listMissions();
      }
    } else {
      const res = await fetchJSON("/api/missions", {
        method: "POST",
        body: JSON.stringify({ title: missionName }),
      });
      push(`nueva misión "${missionName}" → ${res.status}`);
      if (res.ok) {
        setMissionName("");
        await listMissions();
      }
    }
  };

  const startEditMission = (m: Mission) => {
    if (!m.ID) return;
    setEditingMissionId(m.ID);
    setMissionName(m.Title);
  };

  const cancelEditMission = () => {
    setEditingMissionId(null);
    setMissionName("");
  };

  const deleteMission = async (id?: string) => {
    if (!id) return;
    const res = await fetchJSON(`/api/missions/${id}`, {
      method: "DELETE",
    });
    push(`eliminar misión ${id} → ${res.status}`);
    if (res.ok) {
      if (editingMissionId === id) {
        setEditingMissionId(null);
        setMissionName("");
      }
      await listMissions();
    }
  };

  const listMaterials = async () => {
    const res = await fetchJSON("/api/materials", { method: "GET" });
    push(`listar materiales → ${res.status}`);
    if (res.ok) setMaterials(await res.json());
  };

  const createOrUpdateMaterial = async () => {
    if (!materialName.trim()) {
      push("nombre de material requerido");
      return;
    }
    const body = {
      name: materialName,
      stock: Number(materialQty),
    };
    if (editingMaterialId) {
      const res = await fetchJSON(`/api/materials/${editingMaterialId}`, {
        method: "PUT",
        body: JSON.stringify(body),
      });
      push(`actualizar material "${materialName}" → ${res.status}`);
      if (res.ok) {
        setEditingMaterialId(null);
        setMaterialName("");
        setMaterialQty(0);
        await listMaterials();
      }
    } else {
      const res = await fetchJSON("/api/materials", {
        method: "POST",
        body: JSON.stringify(body),
      });
      push(`nuevo material "${materialName}" → ${res.status}`);
      if (res.ok) {
        setMaterialName("");
        setMaterialQty(0);
        await listMaterials();
      }
    }
  };

  const startEditMaterial = (m: Material) => {
    if (!m.ID) return;
    setEditingMaterialId(m.ID);
    setMaterialName(m.Name);
    setMaterialQty(m.Stock);
  };

  const cancelEditMaterial = () => {
    setEditingMaterialId(null);
    setMaterialName("");
    setMaterialQty(0);
  };

  const deleteMaterial = async (id?: string) => {
    if (!id) return;
    const res = await fetchJSON(`/api/materials/${id}`, {
      method: "DELETE",
    });
    push(`eliminar material ${id} → ${res.status}`);
    if (res.ok) {
      if (editingMaterialId === id) {
        setEditingMaterialId(null);
        setMaterialName("");
        setMaterialQty(0);
      }
      await listMaterials();
    }
  };

  const loadAlchemists = async () => {
    const res = await fetchJSON("/api/alchemists", { method: "GET" });
    push(`listar alquimistas → ${res.status}`);
    if (!res.ok) return;
    const list: Alchemist[] = await res.json();
    setAlchemists(list);
    if (!alchemistID && list.length > 0) {
      setAlchemistID(list[0].ID || "");
    }
  };

  const listTransmutations = async () => {
    const res = await fetchJSON("/api/transmutations", { method: "GET" });
    push(`listar transmutaciones → ${res.status}`);
    if (!res.ok) return;
    const list: Transmutation[] = await res.json();
    setTransmutations(list);
  };

  const createTransmutation = async () => {
    if (!alchemistID || !transMaterialID || !transGoal.trim()) {
      push("faltan datos para solicitar la transmutación");
      return;
    }
    const body = {
      AlchemistID: alchemistID,
      Input: [{ MaterialID: transMaterialID, Qty: transQty }],
      Goal: transGoal,
    };
    const res = await fetchJSON("/api/transmutations", {
      method: "POST",
      body: JSON.stringify(body),
    });
    push(
      `solicitud de transmutación (enviada al Consejo para revisión) → ${res.status}`
    );
    if (!res.ok) return;
    const created: Transmutation = await res.json();
    setTransGoal("");
    setTransMaterialID("");
    setTransQty(1);
    setTransmutations((prev) => [created, ...prev]);
  };

  const approveTransmutation = async (id?: string) => {
    if (!id) return;
    const res = await fetchJSON(`/api/transmutations/${id}/approve`, {
      method: "POST",
    });
    push(`validar transmutación ${id} (Consejo) → ${res.status}`);
    if (res.ok) await listTransmutations();
  };

  const rejectTransmutation = async (id?: string) => {
    if (!id) return;
    const res = await fetchJSON(`/api/transmutations/${id}/reject`, {
      method: "POST",
    });
    push(`rechazar transmutación ${id} (Consejo) → ${res.status}`);
    if (res.ok) await listTransmutations();
  };

  const maxStock = materials.reduce(
    (max, m) => (m.Stock > max ? m.Stock : max),
    0
  );

  const roleLabel = role ? ROLE_LABEL[role] : null;

  return (
    <>
      <Head>
        <title>Departamento de Alquimia Estatal – Amestris</title>
        <script src="https://cdn.tailwindcss.com" />
      </Head>

      <div className={cls.page}>
        <header className={`${cls.container} py-8`}>
          <div className="flex items-baseline justify-between gap-4">
            <h1 className={cls.title}>
              {isSupervisor
                ? "Panel del Consejo de Supervisión Alquímica"
                : isAlchemist
                ? "Panel del Alquimista Estatal"
                : "Plataforma del Departamento de Alquimia"}
            </h1>
            <div className="text-sm text-neutral-400">
              {roleLabel
                ? `Sesión iniciada como: ${roleLabel}`
                : "Sin sesión activa (seleccione usuario y contraseña)"}
            </div>
          </div>
          <p className="mt-2 text-sm text-neutral-400">
            Gestión de alquimistas, misiones, materiales, solicitudes de
            transmutación y auditorías, bajo la Ley del Intercambio
            Equivalente.
          </p>
        </header>

        <main className={`${cls.container} pb-20`}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Auth + registro */}
            <section className={cls.card}>
              <h2 className="mb-4 text-xl font-semibold text-white">
                Acceso (Alquimistas y Supervisores)
              </h2>
              <div className="flex flex-col gap-3">
                <input
                  className={cls.input}
                  placeholder="correo institucional"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <input
                  className={cls.input}
                  placeholder="contraseña"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />

                <div className="flex items-center gap-2">
                  <span className="text-xs text-neutral-400">
                    Rol al registrar:
                  </span>
                  <select
                    className={`${cls.input} h-8 !text-xs`}
                    value={registerRole}
                    onChange={(e) =>
                      setRegisterRole(e.target.value as RoleValue)
                    }
                  >
                    <option value="ALCHEMIST">Alquimista Estatal</option>
                    <option value="SUPERVISOR">
                      Supervisor del Consejo Alquímico
                    </option>
                  </select>
                </div>

                {registerRole === "ALCHEMIST" && (
                  <div className="grid grid-cols-1 gap-2 text-xs text-neutral-300">
                    <div>
                      <label className="block mb-1 text-neutral-400">
                        Nombre / alias del alquimista
                      </label>
                      <input
                        className={cls.input}
                        placeholder="Ej: Roy Mustang"
                        value={newAlchName}
                        onChange={(e) => setNewAlchName(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block mb-1 text-neutral-400">
                        Especialidad alquímica
                      </label>
                      <input
                        className={cls.input}
                        placeholder="Ej: Alquimia de fuego, reconstrucción…"
                        value={newAlchSpecialty}
                        onChange={(e) =>
                          setNewAlchSpecialty(e.target.value)
                        }
                      />
                    </div>
                    <div>
                      <label className="block mb-1 text-neutral-400">
                        Rango dentro del Estado
                      </label>
                      <input
                        className={cls.input}
                        placeholder="Ej: State Alchemist, Mayor…"
                        value={newAlchRank}
                        onChange={(e) => setNewAlchRank(e.target.value)}
                      />
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-2 mt-2">
                  <button className={cls.btnAccent} onClick={register}>
                    Registrar usuario
                  </button>
                  <button className={cls.btnAccent} onClick={login}>
                    Iniciar sesión
                  </button>
                  <button className={cls.btnGhost} onClick={logout}>
                    Cerrar sesión
                  </button>
                </div>

                <div
                  className={`text-sm ${
                    token ? "text-emerald-400" : "text-neutral-400"
                  }`}
                >
                  {token
                    ? "Token activo del Departamento de Alquimia"
                    : "Sin token activo"}
                </div>

                <div className="text-xs text-neutral-400">
                  Canal SSE:{" "}
                  <span
                    className={
                      sseStatus === "open"
                        ? "text-emerald-400"
                        : sseStatus === "retry"
                        ? "text-amber-400"
                        : "text-neutral-400"
                    }
                  >
                    {sseStatus === "open"
                      ? "conectado (eventos en tiempo real)"
                      : sseStatus === "retry"
                      ? "reconectando…"
                      : "inicializando…"}
                  </span>
                </div>
              </div>
            </section>

            {/* Misiones */}
            <section className={cls.card}>
              <div className="flex items-center justify-between mb-4">
                <h2 className={cls.h2}>Misiones de campo</h2>
                <div className="flex gap-2">
                  {(isAlchemist || isSupervisor) && (
                    <>
                      <button
                        className={cls.btnAccent}
                        onClick={createOrUpdateMission}
                      >
                        {editingMissionId ? "Guardar misión" : "Crear misión"}
                      </button>
                      <button className={cls.btnGhost} onClick={listMissions}>
                        Listar
                      </button>
                    </>
                  )}
                </div>
              </div>

              <p className="mb-3 text-xs text-neutral-400">
                Los alquimistas pueden registrar misiones y hacer seguimiento;
                el Consejo supervisa el avance y las transmutaciones
                relacionadas.
              </p>

              {(isAlchemist || isSupervisor) && (
                <div className="flex gap-2 mb-4">
                  <input
                    className={`${cls.input} flex-1`}
                    placeholder="título de la misión"
                    value={missionName}
                    onChange={(e) => setMissionName(e.target.value)}
                  />
                  {editingMissionId && (
                    <button
                      className={cls.btnGhost}
                      onClick={cancelEditMission}
                    >
                      Cancelar
                    </button>
                  )}
                </div>
              )}

              <ul className="space-y-1 text-neutral-300 max-h-48 overflow-auto">
                {missions.map((m) => (
                  <li
                    key={m.ID || m.Title}
                    className="flex items-center justify-between gap-2"
                  >
                    <span>{m.Title}</span>
                    {(isAlchemist || isSupervisor) && m.ID && (
                      <div className="flex gap-1 text-[11px]">
                        <button
                          className={`${cls.btnGhost} !px-2 !py-0.5`}
                          onClick={() => startEditMission(m)}
                        >
                          Editar
                        </button>
                        <button
                          className={`${cls.btnGhost} !px-2 !py-0.5`}
                          onClick={() => deleteMission(m.ID)}
                        >
                          Eliminar
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </section>

            {/* Materiales + gráfico */}
            <section className={cls.card}>
              <div className="flex items-center justify-between mb-4">
                <h2 className={cls.h2}>Materiales alquímicos</h2>
                <div className="flex gap-2">
                  {isSupervisor && (
                    <button
                      className={cls.btnAccent}
                      onClick={createOrUpdateMaterial}
                    >
                      {editingMaterialId
                        ? "Guardar material"
                        : "Registrar"}
                    </button>
                  )}
                  {(isSupervisor || isAlchemist) && (
                    <button className={cls.btnGhost} onClick={listMaterials}>
                      Listar
                    </button>
                  )}
                </div>
              </div>

              <p className="mb-3 text-xs text-neutral-400">
                El Supervisor controla el inventario de materiales; los
                Alquimistas solo pueden utilizarlos a través de solicitudes de
                transmutación.
              </p>

              {isSupervisor && (
                <div className="flex flex-col gap-2 mb-4">
                  <div className="flex gap-2">
                    <input
                      className={`${cls.input} flex-1`}
                      placeholder="nombre del material"
                      value={materialName}
                      onChange={(e) => setMaterialName(e.target.value)}
                    />
                    <input
                      className={`${cls.input} w-24 text-right`}
                      type="number"
                      value={materialQty}
                      onChange={(e) =>
                        setMaterialQty(Number(e.target.value || 0))
                      }
                    />
                  </div>
                  {editingMaterialId && (
                    <div>
                      <button
                        className={cls.btnGhost}
                        onClick={cancelEditMaterial}
                      >
                        Cancelar edición
                      </button>
                    </div>
                  )}
                </div>
              )}

              <ul className="space-y-1 text-neutral-300 max-h-40 overflow-auto mb-4">
                {materials.map((m) => (
                  <li
                    key={m.ID || m.Name}
                    className="flex items-center justify-between gap-2"
                  >
                    <div>
                      {m.Name}{" "}
                      <span className="text-neutral-400">
                        · stock: {m.Stock}
                      </span>
                    </div>
                    {isSupervisor && m.ID && (
                      <div className="flex gap-1 text-[11px]">
                        <button
                          className={`${cls.btnGhost} !px-2 !py-0.5`}
                          onClick={() => startEditMaterial(m)}
                        >
                          Editar
                        </button>
                        <button
                          className={`${cls.btnGhost} !px-2 !py-0.5`}
                          onClick={() => deleteMaterial(m.ID)}
                        >
                          Eliminar
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>

              {materials.length > 0 && maxStock > 0 && (
                <div className="mt-2">
                  <div className="text-xs text-neutral-400 mb-1">
                    Uso de materiales (proporción de stock disponible)
                  </div>
                  <div className="space-y-1">
                    {materials.map((m) => {
                      const pct = Math.round((m.Stock / maxStock) * 100);
                      return (
                        <div key={(m.ID || m.Name) + "-bar"}>
                          <div className="flex justify-between text-[10px] text-neutral-400 mb-0.5">
                            <span>{m.Name}</span>
                            <span>{pct}%</span>
                          </div>
                          <div className="h-2 bg-neutral-800 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-emerald-500"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>

            {/* Transmutaciones + Consejo */}
            <section className={cls.card}>
              <div className="flex items-center justify-between mb-4">
                <h2 className={cls.h2}>
                  Solicitudes de transmutación{" "}
                  {role && (
                    <span className="ml-2 text-xs text-neutral-400">
                      (rol actual: {ROLE_LABEL[role]})
                    </span>
                  )}
                </h2>
                <div className="flex gap-2">
                  {(isSupervisor || isAlchemist) && (
                    <>
                      <button
                        className={cls.btnGhost}
                        onClick={loadAlchemists}
                      >
                        Recargar alquimistas
                      </button>
                      <button
                        className={cls.btnGhost}
                        onClick={listTransmutations}
                      >
                        Listar
                      </button>
                    </>
                  )}
                </div>
              </div>

              <p className="mb-3 text-xs text-neutral-400">
                El Alquimista registra su experimento (transmutación) usando
                materiales del inventario. Cada solicitud queda pendiente de
                revisión por el Consejo de Supervisión Alquímica.
              </p>

              {(isAlchemist || isSupervisor) && (
                <>
                  <div className="mb-3">
                    <label className="text-xs text-neutral-400">
                      Alquimista solicitante
                    </label>
                    <select
                      className={cls.input}
                      value={alchemistID}
                      onChange={(e) => setAlchemistID(e.target.value)}
                    >
                      <option value="">Seleccione un alquimista</option>
                      {alchemists.map((a) => (
                        <option key={a.ID} value={a.ID}>
                          {a.Name}
                          {a.Rank ? ` (${a.Rank})` : ""}
                          {a.Skills && a.Skills.length > 0
                            ? ` · ${a.Skills.join(", ")}`
                            : ""}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="mb-3">
                    <label className="text-xs text-neutral-400">
                      Material utilizado
                    </label>
                    <select
                      className={cls.input}
                      value={transMaterialID}
                      onChange={(e) => setTransMaterialID(e.target.value)}
                    >
                      <option value="">Seleccione un material</option>
                      {materials.map((m) => (
                        <option key={m.ID} value={m.ID}>
                          {m.Name} (stock: {m.Stock})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="mb-3">
                    <label className="text-xs text-neutral-400">
                      Cantidad
                    </label>
                    <input
                      type="number"
                      min={1}
                      className={cls.input}
                      value={transQty}
                      onChange={(e) =>
                        setTransQty(Number(e.target.value || 1))
                      }
                    />
                  </div>

                  <div className="mb-4">
                    <label className="text-xs text-neutral-400">
                      Objetivo de la transmutación
                    </label>
                    <input
                      className={cls.input}
                      placeholder="Ej: reforzar estructura, reparar muralla…"
                      value={transGoal}
                      onChange={(e) => setTransGoal(e.target.value)}
                    />
                  </div>

                  <div className="flex gap-2 mb-4">
                    <button
                      className={cls.btnAccent}
                      onClick={createTransmutation}
                    >
                      Solicitar transmutación
                    </button>
                  </div>
                </>
              )}

              <ul className="space-y-2 text-sm text-neutral-200 max-h-56 overflow-auto">
                {transmutations.map((t) => (
                  <li
                    key={t.ID || t.Goal}
                    className="flex items-start justify-between gap-3"
                  >
                    <div>
                      <b>{t.Goal}</b>{" "}
                      {t.EstimatedCost != null && (
                        <span className="text-xs text-neutral-400">
                          (costo estimado: {t.EstimatedCost})
                        </span>
                      )}
                      <div className="text-xs text-neutral-400">
                        Estado:{" "}
<span className={
  t.Status === "APPROVED"
    ? "text-emerald-400"
    : t.Status === "REJECTED"
    ? "text-red-400"
    : t.Status === "COMPLETED"
    ? "text-yellow-400"
    : "text-neutral-400"
}>
  {
    t.Status === "APPROVED" ? "APROBADA" :
    t.Status === "REJECTED" ? "RECHAZADA" :
    t.Status === "COMPLETED" ? "COMPLETADA" :
    "PENDIENTE"
  }
</span>
                      </div>
                    </div>
                    {isSupervisor && t.ID && (
                      <div className="flex flex-col gap-1">
                        <button
                          className={`${cls.btnAccent} !px-2 !py-1 text-xs`}
                          onClick={() => approveTransmutation(t.ID)}
                        >
                          Validar
                        </button>
                        <button
                          className={`${cls.btnGhost} !px-2 !py-1 text-xs`}
                          onClick={() => rejectTransmutation(t.ID)}
                        >
                          Rechazar
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </section>

            {/* Auditoría */}
            <section className={cls.card}>
              <h2 className="mb-4 text-xl font-semibold text-white">
                Eventos del sistema y rastro de auditoría
              </h2>
              <p className="mb-3 text-xs text-neutral-400">
                Cada acción (registro, login, misiones, materiales, solicitudes y
                decisiones del Consejo) genera un evento que puede auditarse.
              </p>
              <ul className="list-disc pl-5 space-y-1 text-sm text-neutral-300 max-h-64 overflow-auto">
                {log.map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
              </ul>
            </section>
          </div>
        </main>
      </div>
    </>
  );
}