"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";

type User = { id: string; email: string; name: string; role: string; active: boolean };
type Resource = {
  id: string;
  name: string;
  type: string;
  capacity: number | null;
  active: boolean;
};
type Service = { id: string; name: string; durationMin: number; priceCents: number; active: boolean };

type Tab = "users" | "rooms" | "services" | "bookings" | "settings";

export default function AdminPanel() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("users");
  const [users, setUsers] = useState<User[]>([]);
  const [rooms, setRooms] = useState<Resource[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    setMsg("");
    try {
      if (tab === "users") setUsers(await api("/api/users"));
      if (tab === "rooms") setRooms(await api("/api/resources"));
      if (tab === "services") setServices(await api("/api/services"));
      if (tab === "bookings") setBookings(await api("/api/bookings?scope=all"));
      if (tab === "settings") setSettings(await api("/api/settings"));
    } catch (e) {
      setMsg((e as Error).message);
    }
  }, [tab]);

  useEffect(() => {
    load();
  }, [load]);

  // ── User actions ──
  async function addUser() {
    const email = prompt("Email?");
    const name = prompt("Name?");
    const role = prompt("Role (ADMIN/TEAM/CUSTOMER)?", "TEAM");
    const password = prompt("Password (min 8)?");
    if (!email || !name || !role || !password) return;
    try {
      await api("/api/users", {
        method: "POST",
        body: JSON.stringify({ email, name, role, password }),
      });
      load();
    } catch (e) {
      setMsg((e as Error).message);
    }
  }
  async function toggleUser(u: User) {
    await api(`/api/users/${u.id}`, {
      method: "PATCH",
      body: JSON.stringify({ active: !u.active }),
    });
    load();
  }

  // ── Room actions ──
  async function addRoom() {
    const name = prompt("Room name?");
    const type = prompt("Type (STUDIO/MEETING_ROOM/EQUIPMENT)?", "MEETING_ROOM");
    if (!name || !type) return;
    await api("/api/resources", {
      method: "POST",
      body: JSON.stringify({ name, type }),
    });
    load();
  }
  async function delRoom(id: string) {
    if (!confirm("Delete / deactivate this resource?")) return;
    await api(`/api/resources/${id}`, { method: "DELETE" });
    load();
  }

  // ── Service actions ──
  async function addService() {
    const name = prompt("Service name?");
    if (!name) return;
    await api("/api/services", { method: "POST", body: JSON.stringify({ name }) });
    load();
  }
  async function delService(id: string) {
    await api(`/api/services/${id}`, { method: "DELETE" });
    load();
  }

  async function setStatus(id: string, status: string) {
    await api(`/api/bookings/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    load();
  }

  async function saveSettings() {
    await api("/api/settings", { method: "PUT", body: JSON.stringify(settings) });
    setMsg("Settings saved.");
  }

  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const TABS: Tab[] = ["users", "rooms", "services", "bookings", "settings"];

  return (
    <main className="min-h-screen p-5 max-w-6xl mx-auto">
      <header className="flex items-center justify-between mb-6">
        <div>
          <div className="text-lg font-bold tracking-wide">
            MEDIASERV <span style={{ color: "var(--purp)" }}>MINDS</span>
          </div>
          <p className="text-muted text-xs font-mono">ADMIN PANEL</p>
        </div>
        <div className="flex gap-2">
          <a className="btn" href="/dashboard">
            Dashboard
          </a>
          <button className="btn" onClick={logout}>
            Sign out
          </button>
        </div>
      </header>

      <div className="flex gap-1 mb-4 flex-wrap">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className="btn"
            style={{
              background: tab === t ? "var(--blue)" : "var(--surf2)",
              color: tab === t ? "#fff" : "var(--txt)",
            }}
          >
            {t}
          </button>
        ))}
      </div>

      {msg && (
        <p className="text-xs mb-3" style={{ color: "var(--amb)" }}>
          {msg}
        </p>
      )}

      <section className="card p-5">
        {tab === "users" && (
          <>
            <div className="flex justify-between mb-3">
              <h2 className="font-semibold">Users</h2>
              <button className="btn btn-primary" onClick={addUser}>
                Add user
              </button>
            </div>
            {users.map((u) => (
              <div
                key={u.id}
                className="flex justify-between items-center py-2 border-b"
                style={{ borderColor: "var(--bord)" }}
              >
                <div>
                  <div className="text-sm font-medium">{u.name}</div>
                  <div className="text-xs text-muted">
                    {u.email} · {u.role}
                  </div>
                </div>
                <button className="btn text-[11px] py-1" onClick={() => toggleUser(u)}>
                  {u.active ? "Deactivate" : "Activate"}
                </button>
              </div>
            ))}
          </>
        )}

        {tab === "rooms" && (
          <>
            <div className="flex justify-between mb-3">
              <h2 className="font-semibold">Rooms & equipment</h2>
              <button className="btn btn-primary" onClick={addRoom}>
                Add resource
              </button>
            </div>
            {rooms.map((r) => (
              <div
                key={r.id}
                className="flex justify-between items-center py-2 border-b"
                style={{ borderColor: "var(--bord)" }}
              >
                <div>
                  <div className="text-sm font-medium">{r.name}</div>
                  <div className="text-xs text-muted">
                    {r.type}
                    {r.capacity ? ` · ${r.capacity} ppl` : ""}
                  </div>
                </div>
                <button className="btn text-[11px] py-1" onClick={() => delRoom(r.id)}>
                  Delete
                </button>
              </div>
            ))}
          </>
        )}

        {tab === "services" && (
          <>
            <div className="flex justify-between mb-3">
              <h2 className="font-semibold">Services</h2>
              <button className="btn btn-primary" onClick={addService}>
                Add service
              </button>
            </div>
            {services.map((s) => (
              <div
                key={s.id}
                className="flex justify-between items-center py-2 border-b"
                style={{ borderColor: "var(--bord)" }}
              >
                <div>
                  <div className="text-sm font-medium">{s.name}</div>
                  <div className="text-xs text-muted">
                    {s.durationMin} min · {(s.priceCents / 100).toFixed(2)}
                  </div>
                </div>
                <button className="btn text-[11px] py-1" onClick={() => delService(s.id)}>
                  Delete
                </button>
              </div>
            ))}
          </>
        )}

        {tab === "bookings" && (
          <>
            <h2 className="font-semibold mb-3">All bookings</h2>
            {bookings.map((b) => (
              <div
                key={b.id}
                className="flex justify-between items-center py-2 border-b"
                style={{ borderColor: "var(--bord)" }}
              >
                <div>
                  <div className="text-sm font-medium">
                    {b.resource.name} — {b.customerName}
                  </div>
                  <div className="text-xs text-muted font-mono">
                    {new Date(b.startTime).toLocaleString()} · {b.status}
                  </div>
                </div>
                <div className="flex gap-1">
                  <button
                    className="btn text-[11px] py-1"
                    onClick={() => setStatus(b.id, "CONFIRMED")}
                  >
                    Approve
                  </button>
                  <button
                    className="btn text-[11px] py-1"
                    onClick={() => setStatus(b.id, "REJECTED")}
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
            {!bookings.length && <p className="text-muted text-xs">No bookings.</p>}
          </>
        )}

        {tab === "settings" && (
          <>
            <h2 className="font-semibold mb-3">Website content & settings</h2>
            {Object.entries(settings).map(([k, v]) => (
              <div key={k} className="mb-3">
                <label className="text-xs text-muted">{k}</label>
                <input
                  className="fi mt-1"
                  value={v}
                  onChange={(e) => setSettings({ ...settings, [k]: e.target.value })}
                />
              </div>
            ))}
            <button className="btn btn-primary mt-2" onClick={saveSettings}>
              Save settings
            </button>
          </>
        )}
      </section>
    </main>
  );
}
