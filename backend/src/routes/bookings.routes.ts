import { Router } from "express";
import { z } from "zod";
import { prisma } from "../prisma";
import { authenticate, requireAdmin, AuthedRequest } from "../auth/middleware";

export const bookingsRouter = Router();

type Failure = { status: number; error: string };

const ticketsSchema = z.object({ tickets: z.number().int().min(1) });
const seatsSchema = z.object({ seats: z.number().int().min(1) });

// Parses a URL id; returns null if it is not a whole number.
const toId = (value: string) => {
  const n = Number(value);
  return Number.isInteger(n) ? n : null;
};

// Book tickets. Seats are claimed with ONE conditional update, so two users
// booking at the same time can never oversell the event.
bookingsRouter.post("/events/:id/book", authenticate, async (req, res) => {
  const parsed = ticketsSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Tickets must be a whole number of at least 1" });
  }
  const eventId = toId(req.params.id);
  if (eventId === null) return res.status(404).json({ error: "Event not found" });

  const { tickets } = parsed.data;
  const userId = (req as AuthedRequest).auth!.userId;

  const result = await prisma.$transaction(
    async (tx): Promise<Failure | { booking: unknown }> => {
      const now = new Date();
      // Succeeds only if the event is upcoming AND has enough seats.
      const claimed = await tx.event.updateMany({
        where: { id: eventId, dateTime: { gt: now }, seatsAvailable: { gte: tickets } },
        data: { seatsAvailable: { decrement: tickets } },
      });

      if (claimed.count === 0) {
        // Work out why, so the user gets a clear error. Nothing was changed.
        const event = await tx.event.findUnique({ where: { id: eventId } });
        if (!event) return { status: 404, error: "Event not found" };
        if (event.dateTime <= now) return { status: 400, error: "Event has already started" };
        return { status: 409, error: `Only ${event.seatsAvailable} seats available` };
      }

      const event = await tx.event.findUniqueOrThrow({ where: { id: eventId } });
      const booking = await tx.booking.create({
        data: { userId, eventId, tickets, totalPrice: event.price * tickets },
      });
      return { booking };
    }
  );

  if ("error" in result) return res.status(result.status).json({ error: result.error });
  return res.status(201).json(result.booking);
});

// Add seats to an event (admin only).
bookingsRouter.post("/events/:id/add-seats", authenticate, requireAdmin, async (req, res) => {
  const parsed = seatsSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Seats must be a whole number of at least 1" });
  }
  const eventId = toId(req.params.id);
  const existing =
    eventId === null ? null : await prisma.event.findUnique({ where: { id: eventId } });
  if (!existing) return res.status(404).json({ error: "Event not found" });

  const event = await prisma.event.update({
    where: { id: existing.id },
    data: { seatsAvailable: { increment: parsed.data.seats } },
  });
  return res.json(event);
});

// The logged-in user's bookings, newest first.
bookingsRouter.get("/bookings/me", authenticate, async (req, res) => {
  const userId = (req as AuthedRequest).auth!.userId;
  const bookings = await prisma.booking.findMany({
    where: { userId },
    include: { event: true },
    orderBy: { bookedAt: "desc" },
  });
  return res.json(bookings);
});

// Cancel a booking: only the owner, only before the event starts, only once.
bookingsRouter.post("/bookings/:id/cancel", authenticate, async (req, res) => {
  const id = toId(req.params.id);
  const userId = (req as AuthedRequest).auth!.userId;

  const result = await prisma.$transaction(
    async (tx): Promise<Failure | { booking: unknown }> => {
      const booking =
        id === null
          ? null
          : await tx.booking.findUnique({ where: { id }, include: { event: true } });
      if (!booking) return { status: 404, error: "Booking not found" };
      if (booking.userId !== userId) {
        return { status: 403, error: "You can only cancel your own bookings" };
      }
      if (booking.status === "CANCELLED") {
        return { status: 409, error: "Booking is already cancelled" };
      }
      if (booking.event.dateTime <= new Date()) {
        return { status: 400, error: "Event has already started" };
      }

      // Only flips CONFIRMED -> CANCELLED once, so seats are returned exactly once.
      const flipped = await tx.booking.updateMany({
        where: { id: booking.id, status: "CONFIRMED" },
        data: { status: "CANCELLED" },
      });
      if (flipped.count === 0) return { status: 409, error: "Booking is already cancelled" };

      await tx.event.update({
        where: { id: booking.eventId },
        data: { seatsAvailable: { increment: booking.tickets } },
      });
      return { booking: await tx.booking.findUniqueOrThrow({ where: { id: booking.id } }) };
    }
  );

  if ("error" in result) return res.status(result.status).json({ error: result.error });
  return res.json(result.booking);
});