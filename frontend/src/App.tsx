import { Link, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import type { ReactNode } from "react";
import { useAuth } from "./auth";
import Login from "./pages/Login";
import Events from "./pages/Events";
import MyBookings from "./pages/MyBookings";
import Admin from "./pages/Admin";

function RequireAuth({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  return user ? <>{children}</> : <Navigate to="/login" replace />;
}

function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <header className="bg-gradient-to-r from-indigo-600 to-fuchsia-600 text-white shadow">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link to="/" className="text-xl font-bold">🎟️ TicketHub</Link>
        {user && (
          <nav className="flex flex-wrap items-center gap-4 text-sm">
            <Link to="/" className="hover:underline">Events</Link>
            <Link to="/bookings" className="hover:underline">My Bookings</Link>
            {user.role === "ADMIN" && <Link to="/admin" className="hover:underline">Admin</Link>}
            <span className="rounded-full bg-white/20 px-3 py-1">{user.name}</span>
            <button
              onClick={() => { logout(); navigate("/login"); }}
              className="rounded bg-white px-3 py-1 font-medium text-indigo-700 hover:bg-indigo-50"
            >
              Logout
            </button>
          </nav>
        )}
      </div>
    </header>
  );
}

export default function App() {
  return (
    <>
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-6">
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<RequireAuth><Events /></RequireAuth>} />
          <Route path="/bookings" element={<RequireAuth><MyBookings /></RequireAuth>} />
          <Route path="/admin" element={<RequireAuth><Admin /></RequireAuth>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  );
}