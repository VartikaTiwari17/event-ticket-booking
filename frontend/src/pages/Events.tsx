import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import type { EventItem } from "../api";

const CATEGORIES = ["concert", "conference", "sports", "theatre"];
const money = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const when = (iso: string) => new Date(iso).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });

export default function Events() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [filters, setFilters] = useState({ name: "", venue: "", category: "", minPrice: "", maxPrice: "", from: "", to: "" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [booking, setBooking] = useState<EventItem | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([k, v]) => {
        if (!v) return;
        // Date inputs give local time; send them as ISO strings.
        params.set(k, k === "from" || k === "to" ? new Date(v).toISOString() : v);
      });
      setEvents(await api<EventItem[]>(`/events/search?${params.toString()}`));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => { load(); }, [load]);

  const field = "rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none";
  const set = (k: string, v: string) => setFilters((f) => ({ ...f, [k]: v }));

  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">Upcoming events</h1>

      <div className="mb-6 grid gap-3 rounded-2xl bg-white p-4 shadow sm:grid-cols-2 lg:grid-cols-4">
        <input className={field} placeholder="Search by name" value={filters.name} onChange={(e) => set("name", e.target.value)} />
        <input className={field} placeholder="Venue" value={filters.venue} onChange={(e) => set("venue", e.target.value)} />
        <select className={field} value={filters.category} onChange={(e) => set("category", e.target.value)}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <div className="flex gap-2">
          <input className={`${field} w-1/2`} type="number" min="0" placeholder="Min ₹" value={filters.minPrice} onChange={(e) => set("minPrice", e.target.value)} />
          <input className={`${field} w-1/2`} type="number" min="0" placeholder="Max ₹" value={filters.maxPrice} onChange={(e) => set("maxPrice", e.target.value)} />
        </div>
        <label className="text-xs text-slate-500">From
          <input className={`${field} mt-1 w-full`} type="date" value={filters.from} onChange={(e) => set("from", e.target.value)} />
        </label>
        <label className="text-xs text-slate-500">To
          <input className={`${field} mt-1 w-full`} type="date" value={filters.to} onChange={(e) => set("to", e.target.value)} />
        </label>
        <button
          onClick={() => setFilters({ name: "", venue: "", category: "", minPrice: "", maxPrice: "", from: "", to: "" })}
          className="self-end rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-100"
        >
          Clear filters
        </button>
      </div>

      {message && <p className="mb-4 rounded bg-green-50 px-3 py-2 text-green-700">{message}</p>}
      {error && <p className="mb-4 rounded bg-red-50 px-3 py-2 text-red-600">{error}</p>}
      {loading && <p className="text-slate-500">Loading events...</p>}
      {!loading && events.length === 0 && <p className="text-slate-500">No events match your search.</p>}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {events.map((ev) => {
          const started = new Date(ev.dateTime).getTime() <= Date.now();
          const soldOut = ev.seatsAvailable <= 0;
          return (
            <div key={ev.id} className="flex flex-col rounded-2xl bg-white p-5 shadow transition hover:shadow-lg">
              <div className="mb-2 flex items-center justify-between">
                <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-medium capitalize text-indigo-700">{ev.category}</span>
                <span className="text-xs text-slate-400">{ev.code}</span>
              </div>
              <h2 className="text-lg font-semibold">{ev.name}</h2>
              <p className="text-sm text-slate-500">📍 {ev.venue}</p>
              <p className="text-sm text-slate-500">🗓️ {when(ev.dateTime)}</p>
              <div className="mt-3 flex items-end justify-between">
                <span className="text-xl font-bold text-indigo-600">{money(ev.price)}</span>
                <span className={`text-sm ${soldOut ? "text-red-600" : "text-slate-500"}`}>
                  {soldOut ? "Sold out" : `${ev.seatsAvailable} seats left`}
                </span>
              </div>
              <button
                disabled={soldOut || started}
                onClick={() => { setMessage(""); setBooking(ev); }}
                className="mt-4 rounded-lg bg-indigo-600 py-2 font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                {started ? "Already started" : soldOut ? "Sold out" : "Book"}
              </button>
            </div>
          );
        })}
      </div>

      {booking && (
        <BookModal
          event={booking}
          onClose={() => setBooking(null)}
          onBooked={(text) => { setBooking(null); setMessage(text); load(); }}
        />
      )}
    </div>
  );
}

function BookModal({ event, onClose, onBooked }: { event: EventItem; onClose: () => void; onBooked: (msg: string) => void }) {
  const [tickets, setTickets] = useState(1);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    setBusy(true);
    setError("");
    try {
      await api(`/events/${event.id}/book`, { method: "POST", body: { tickets } });
      onBooked(`Booked ${tickets} ticket(s) for ${event.name}.`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-10 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
        <h3 className="text-lg font-bold">{event.name}</h3>
        <p className="mb-4 text-sm text-slate-500">{event.seatsAvailable} seats available</p>
        <label className="text-sm font-medium">Number of tickets</label>
        <input
          type="number" min={1} max={event.seatsAvailable} value={tickets}
          onChange={(e) => setTickets(Number(e.target.value))}
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
        />
        <p className="mt-3 text-lg font-semibold">Total: ₹{(event.price * (tickets || 0)).toLocaleString("en-IN")}</p>
        {error && <p className="mt-3 rounded bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}
        <div className="mt-5 flex gap-3">
          <button onClick={onClose} className="flex-1 rounded-lg border border-slate-300 py-2 hover:bg-slate-100">Cancel</button>
          <button onClick={confirm} disabled={busy} className="flex-1 rounded-lg bg-indigo-600 py-2 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
            {busy ? "Booking..." : "Confirm"}
          </button>
        </div>
      </div>
    </div>
  );
}