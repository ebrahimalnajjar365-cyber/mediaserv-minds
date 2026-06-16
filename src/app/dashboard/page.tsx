"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";

type Resource = { id: string; name: string; type: string; slotMinutes: number };
type Booking = {
  id: string;
  customerName: string;
  phone: string;
  email: string;
  status: string;
  startTime: string;
  endTime: string;
  notes: string | null;
  resource: { name: string };
  createdBy: { name: string } | null;
};
type Slot = { start: string; end: string; available: boolean };

const STATUS_COLOR: Record<string, string> = {
  PENDING: "var(--amb)",
  CONFIRMED: "var(--grn)",
  REJECTED: "var(--red)",
  CANCELLED: "var(--muted)",
  COMPLETED: "var(--blue)",
};

function fmt(iso: string) {
  return new Date(iso).toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
function timeOnly(iso: string) {
  return new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function Dashboard() {
  const router = useRouter();
  const [resources, setResources] = useState<Resource[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [scope, setScope] = useState<"today" | "upcoming" | "all">("today");
  const [selResource, setSelResource] = useState<string>("");
  const [day, setDay] = useState<string>(new Date().toISOString().slice(0, 10));
  const [slots, setSlots] = useState<Slot[]>([]);
  const [picked, setPicked] = useState<Slot[]>([]);
  const [form, setForm] = useState({ customerName: "", phone: "", email: "", notes: "" });
  const [msg, setMsg] = useState("");

  const loadResources = useCallback(async () => {
    const rooms = await api<Resource[]>("/api/resources");
    const bookable = rooms.filter((r) => r.type !== "EQUIPMENT");
    setResources(bookable);
    if (!selResource && bookable[0]) setSelResource(bookable[0].id);
  }, [selResource]);

  const loadBookings = useCallback(async () => {
    const data = await api<Booking[]>(`/api/bookings?scope=${scope}`);
    setBookings(data);
  }, [scope]);

  const loadSlots = useCallback(async () => {
    if (!selResource) return;
    const data = await api<{ slots: Slot[] }>(
      `/api/bookings/availability?resourceId=${selResource}&day=${day}`
    );
    setSlots(data.slots);
    setPicked([]);
  }, [selResource, day]);

  useEffect(() => {
    loadResources();
  }, [loadResources]);
  useEffect(() => {
    loadBookings();
  }, [loadBookings]);
  useEffect(() => {
    loadSlots();
  }, [loadSlots]);

  // ── Polling: keeps the whole team in sync (every 8s) ──
  useEffect(() => {
    const t = setInterval(() => {
      loadBookings();
      loadSlots();
    }, 8000);
    return () => clearInterval(t);
  }, [loadBookings, loadSlots]);

  function togglePick(s: Slot) {
    if (!s.available) return;
    setPicked((prev) => {
      const has = prev.find((p) => p.start === s.start);
      if (has) return prev.filter((p) => p.start !== s.start);
      return [...prev, s].sort((a, b) => a.start.localeCompare(b.start));
    });
  }

  async function book() {
    setMsg("");
    if (!picked.length) return setMsg("Pick at least one slot.");
    if (!form.customerName || !form.phone || !form.email)
      return setMsg("Name, phone and email are required.");
    const start = picked[0].start;
    const end = picked[picked.length - 1].end;
    const type =
      resources.find((r) => r.id === selResource)?.type === "STUDIO"
        ? "STUDIO_SESSION"
        : "MEETING";
    try {
      await api("/api/bookings", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          type,
          resourceId: selResource,
          startTime: start,
          endTime: end,
        }),
      });
      setMsg("Booked.");
      setForm({ customerName: "", phone: "", email: "", notes: "" });
      await Promise.all([loadBookings(), loadSlots()]);
    } catch (e) {
      setMsg((e as Error).message);
    }
  }

  async function setStatus(id: string, status: string) {
    await api(`/api/bookings/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    loadBookings();
  }

  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <main className="min-h-screen p-5 max-w-6xl mx-auto">
      <header className="flex items-center justify-between mb-6">
        <div>
          <div className="text-lg font-bold tracking-wide">
            MEDIASERV <span style={{ color: "var(--purp)" }}>MINDS</span>
          </div>
          <p className="text-muted text-xs font-mono">TEAM DASHBOARD</p>
        </div>
        <div className="flex gap-2">
          <a className="btn" href="/admin">
            Admin
          </a>
          <button className="btn" onClick={logout}>
            Sign out
          </button>
        </div>
      </header>

      <div className="grid md:grid-cols-2 gap-5">
        {/* ── Booking panel ── */}
        <section className="card p-5">
          <h2 className="font-semibold mb-3">New booking</h2>
          <div className="flex gap-2 mb-3">
            <select
              className="fi"
              value={selResource}
              onChange={(e) => setSelResource(e.target.value)}
            >
              {resources.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            <input
              type="date"
              className="fi"
              value={day}
              onChange={(e) => setDay(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-6 gap-1 mb-3 max-h-44 overflow-auto">
            {slots.map((s) => {
              const on = picked.find((p) => p.start === s.start);
              return (
                <button
                  key={s.start}
                  onClick={() => togglePick(s)}
                  disabled={!s.available}
                  className="text-[10px] rounded py-1"
                  style={{
                    background: on
                      ? "var(--blue)"
                      : s.available
                        ? "var(--surf2)"
                        : "transparent",
                    color: on ? "#fff" : s.available ? "var(--txt)" : "var(--muted)",
                    border: "1px solid var(--bord)",
                    opacity: s.available ? 1 : 0.4,
                    cursor: s.available ? "pointer" : "default",
                    textDecoration: s.available ? "none" : "line-through",
                  }}
                >
                  {timeOnly(s.start)}
                </button>
              );
            })}
            {!slots.length && (
              <p className="text-muted text-xs col-span-6">No slots for this day.</p>
            )}
          </div>

          <div className="grid gap-2">
            <input
              className="fi"
              placeholder="Customer name *"
              value={form.customerName}
              onChange={(e) => setForm({ ...form, customerName: e.target.value })}
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                className="fi"
                placeholder="Phone *"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
              <input
                className="fi"
                placeholder="Email *"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <textarea
              className="fi"
              placeholder="Notes"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
            <button className="btn btn-primary" onClick={book}>
              Create booking
            </button>
            {msg && (
              <p className="text-xs" style={{ color: "var(--amb)" }}>
                {msg}
              </p>
            )}
          </div>
        </section>

        {/* ── Bookings list ── */}
        <section className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold">Bookings</h2>
            <div className="flex gap-1">
              {(["today", "upcoming", "all"] as const).map((sc) => (
                <button
                  key={sc}
                  onClick={() => setScope(sc)}
                  className="btn text-[11px] py-1 px-2"
                  style={{
                    background: scope === sc ? "var(--blue)" : "var(--surf2)",
                    color: scope === sc ? "#fff" : "var(--txt)",
                  }}
                >
                  {sc}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2 max-h-[28rem] overflow-auto">
            {bookings.map((b) => (
              <div
                key={b.id}
                className="rounded-brand p-3"
                style={{ background: "var(--surf2)", border: "1px solid var(--bord)" }}
              >
                <div className="flex justify-between items-start">
                  <div>
                    <div className="font-medium text-sm">{b.resource.name}</div>
                    <div className="text-xs text-muted">
                      {b.customerName} · {b.phone}
                    </div>
                    <div className="text-xs text-muted">{b.email}</div>
                    <div className="text-[11px] mt-1 font-mono">
                      {fmt(b.startTime)} → {timeOnly(b.endTime)}
                    </div>
                    {b.notes && (
                      <div className="text-[11px] text-muted mt-1">{b.notes}</div>
                    )}
                  </div>
                  <span
                    className="text-[10px] font-semibold px-2 py-0.5 rounded"
                    style={{
                      color: STATUS_COLOR[b.status],
                      border: `1px solid ${STATUS_COLOR[b.status]}`,
                    }}
                  >
                    {b.status}
                  </span>
                </div>
                {(b.status === "PENDING" || b.status === "CONFIRMED") && (
                  <div className="flex gap-2 mt-2">
                    {b.status === "PENDING" && (
                      <button
                        className="btn text-[11px] py-1"
                        onClick={() => setStatus(b.id, "CONFIRMED")}
                      >
                        Approve
                      </button>
                    )}
                    <button
                      className="btn text-[11px] py-1"
                      onClick={() => setStatus(b.id, "REJECTED")}
                    >
                      Reject
                    </button>
                    <button
                      className="btn text-[11px] py-1"
                      onClick={() => setStatus(b.id, "CANCELLED")}
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            ))}
            {!bookings.length && (
              <p className="text-muted text-xs">No bookings in this view.</p>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
