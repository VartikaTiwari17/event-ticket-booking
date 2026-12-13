import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import type { Booking } from "../api";

export default function MyBookings() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setBookings(await api<Booking[]>("/bookings/me"));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const cancel = async (id: number) => {
    if (!window.confirm("Cancel this booking?")) return;
    setError("");
    try {
      await api(`/bookings/${id}/cancel`, { method: "POST" });
      load();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">My bookings</h1>
      {error && <p className="mb-4 rounded bg-red-50 px-3 py-2 text-red-600">{error}</p>}
      {loading && <p className="text-slate-500">Loading...</p>}
      {!loading && bookings.length === 0 && <p className="text-slate-500">You have no bookings yet.</p>}

      <div className="space-y-4">
        {bookings.map((b) => {
          const canCancel = b.status === "CONFIRMED" && new Date(b.event.dateTime).getTime() > Date.now();
          return (
            <div key={b.id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white p-5 shadow">
              <div>
                <h2 className="text-lg font-semibold">{b.event.name}</h2>
                <p className="text-sm text-slate-500">📍 {b.event.venue} · 🗓️ {new Date(b.event.dateTime).toLocaleString()}</p>
                <p className="text-sm text-slate-500">
                  {b.tickets} ticket(s) · Total ₹{b.totalPrice.toLocaleString("en-IN")} · Booked {new Date(b.bookedAt).toLocaleString()}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className={`rounded-full px-3 py-1 text-xs font-medium ${b.status === "CONFIRMED" ? "bg-green-100 text-green-700" : "bg-slate-200 text-slate-600"}`}>
                  {b.status.toLowerCase()}
                </span>
                {canCancel && (
                  <button onClick={() => cancel(b.id)} className="rounded-lg border border-red-300 px-3 py-1 text-sm text-red-600 hover:bg-red-50">
                    Cancel
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}