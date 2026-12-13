import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Navigate } from "react-router-dom";
import { api } from "../api";
import type { EventItem } from "../api";
import { useAuth } from "../auth";

const CATEGORIES = ["concert", "conference", "sports", "theatre"];
const empty = { code: "", name: "", venue: "", category: "concert", dateTime: "", price: "", seatsAvailable: "" };

// Converts an ISO date to the value a datetime-local input expects.
const toLocalInput = (iso: string) => {
  const d = new Date(iso);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

export default function Admin() {
  const { user } = useAuth();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [form, setForm] = useState(empty);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    try {
      setEvents(await api<EventItem[]>("/events"));
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (user?.role !== "ADMIN") return <Navigate to="/" replace />;

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");
    const body = {
      code: form.code,
      name: form.name,
      venue: form.venue,
      category: form.category,
      dateTime: new Date(form.dateTime).toISOString(),
      price: Number(form.price),
      seatsAvailable: Number(form.seatsAvailable),
    };
    try {
      if (editingId) await api(`/events/${editingId}`, { method: "PUT", body });
      else await api("/events", { method: "POST", body });
      setMessage(editingId ? "Event updated." : "Event created.");
      setForm(empty);
      setEditingId(null);
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const edit = (ev: EventItem) => {
    setEditingId(ev.id);
    setForm({
      code: ev.code, name: ev.name, venue: ev.venue, category: ev.category,
      dateTime: toLocalInput(ev.dateTime), price: String(ev.price), seatsAvailable: String(ev.seatsAvailable),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const remove = async (ev: EventItem) => {
    if (!window.confirm(`Delete "${ev.name}"?`)) return;
    try {
      await api(`/events/${ev.id}`, { method: "DELETE" });
      load();
    } catch {
      setError("Could not delete (the event may already have bookings).");
    }
  };

  const addSeats = async (ev: EventItem) => {
    const input = window.prompt(`How many seats to add to "${ev.name}"?`, "10");
    if (!input) return;
    try {
      await api(`/events/${ev.id}/add-seats`, { method: "POST", body: { seats: Number(input) } });
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const field = "rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none";

  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">Admin panel</h1>

      <form onSubmit={submit} className="mb-8 grid gap-3 rounded-2xl bg-white p-5 shadow sm:grid-cols-2 lg:grid-cols-3">
        <h2 className="font-semibold sm:col-span-2 lg:col-span-3">{editingId ? "Edit event" : "Add a new event"}</h2>
        <input className={field} placeholder="Event code (unique)" value={form.code} onChange={(e) => set("code", e.target.value)} required />
        <input className={field} placeholder="Name" value={form.name} onChange={(e) => set("name", e.target.value)} required />
        <input className={field} placeholder="Venue" value={form.venue} onChange={(e) => set("venue", e.target.value)} required />
        <select className={field} value={form.category} onChange={(e) => set("category", e.target.value)}>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <input className={field} type="datetime-local" value={form.dateTime} onChange={(e) => set("dateTime", e.target.value)} required />
        <input className={field} type="number" min="0" placeholder="Ticket price" value={form.price} onChange={(e) => set("price", e.target.value)} required />
        <input className={field} type="number" min="0" placeholder="Seats available" value={form.seatsAvailable} onChange={(e) => set("seatsAvailable", e.target.value)} required />
        <div className="flex gap-2 sm:col-span-2 lg:col-span-2">
          <button className="rounded-lg bg-indigo-600 px-5 py-2 font-semibold text-white hover:bg-indigo-700">{editingId ? "Save changes" : "Create event"}</button>
          {editingId && (
            <button type="button" onClick={() => { setEditingId(null); setForm(empty); }} className="rounded-lg border border-slate-300 px-5 py-2 hover:bg-slate-100">Cancel edit</button>
          )}
        </div>
      </form>

      {message && <p className="mb-4 rounded bg-green-50 px-3 py-2 text-green-700">{message}</p>}
      {error && <p className="mb-4 rounded bg-red-50 px-3 py-2 text-red-600">{error}</p>}

      <div className="overflow-x-auto rounded-2xl bg-white shadow">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100 text-slate-600">
            <tr>
              <th className="p-3">Code</th><th className="p-3">Name</th><th className="p-3">When</th>
              <th className="p-3">Price</th><th className="p-3">Seats</th><th className="p-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {events.map((ev) => (
              <tr key={ev.id} className="border-t">
                <td className="p-3">{ev.code}</td>
                <td className="p-3">{ev.name}</td>
                <td className="p-3">{new Date(ev.dateTime).toLocaleString()}</td>
                <td className="p-3">₹{ev.price}</td>
                <td className="p-3">{ev.seatsAvailable}</td>
                <td className="space-x-2 p-3">
                  <button onClick={() => edit(ev)} className="text-indigo-600 hover:underline">Edit</button>
                  <button onClick={() => addSeats(ev)} className="text-green-600 hover:underline">Add seats</button>
                  <button onClick={() => remove(ev)} className="text-red-600 hover:underline">Delete</button>
                </td>
              </tr>
            ))}
            {events.length === 0 && <tr><td colSpan={6} className="p-4 text-slate-500">No upcoming events.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}