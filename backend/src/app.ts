import express from "express";
import cors from "cors";
import { authRouter } from "./routes/auth.routes";
import { eventsRouter } from "./routes/events.routes";
import { bookingsRouter } from "./routes/bookings.routes";
export const app = express();

app.use(cors());
app.use(express.json());
app.use("/api/auth", authRouter);
app.use("/api/events", eventsRouter);
app.use("/api", bookingsRouter);