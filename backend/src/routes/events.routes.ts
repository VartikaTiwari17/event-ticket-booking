import { Router } from "express";
import { z } from "zod";
import { prisma } from "../prisma";
import { authenticate, requireAdmin } from "../auth/middleware";

export const eventsRouter = Router();

const createSchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  venue: z.string().min(1),
  category: z.string().min(1),
  dateTime: z.coerce.date(),
  price: z.number().min(0),
  seatsAvailable: z.number().int().min(0),
});
const updateSchema = createSchema.partial();

const searchSchema = z.object({
  name: z.string().optional(),
  venue: z.string().optional(),
  category: z.string().optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

// Prisma "unique constraint" error code.
const isDuplicate = (e: unknown) => (e as { code?: string }).code === "P2002";

// All event routes require a logged-in user.
eventsRouter.use(authenticate);

// List upcoming events only.
eventsRouter.get("/", async (_req, res) => {
  const events = await prisma.event.findMany({
    where: { dateTime: { gt: new Date() } },
    orderBy: { dateTime: "asc" },
  });
  res.json(events);
});

// Search upcoming events by name, venue, category, date range or price range.
// All filters are optional and combine with AND.
// Must stay above the "/:id" routes so "search" is not read as an id.
eventsRouter.get("/search", async (req, res) => {
  const parsed = searchSchema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ error: "Invalid search filters" });
  const { name, venue, category, minPrice, maxPrice, from, to } = parsed.data;

  // SQLite "contains" is case-insensitive for ASCII text.
  const events = await prisma.event.findMany({
    where: {
      dateTime: { gt: new Date(), ...(from && { gte: from }), ...(to && { lte: to }) },
      ...(name && { name: { contains: name } }),
      ...(venue && { venue: { contains: venue } }),
      ...(category && { category: { equals: category } }),
      ...((minPrice !== undefined || maxPrice !== undefined) && {
        price: {
          ...(minPrice !== undefined && { gte: minPrice }),
          ...(maxPrice !== undefined && { lte: maxPrice }),
        },
      }),
    },
    orderBy: { dateTime: "asc" },
  });
  return res.json(events);
});

// Create an event (admin only). Event codes must be unique.
eventsRouter.post("/", requireAdmin, async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid event data" });
  try {
    const event = await prisma.event.create({ data: parsed.data });
    return res.status(201).json(event);
  } catch (e) {
    if (isDuplicate(e)) return res.status(409).json({ error: "Event code already exists" });
    throw e;
  }
});

// Update an event (admin only).
eventsRouter.put("/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid event data" });
  const existing = await prisma.event.findUnique({ where: { id } });
  if (!existing) return res.status(404).json({ error: "Event not found" });
  try {
    const event = await prisma.event.update({ where: { id }, data: parsed.data });
    return res.json(event);
  } catch (e) {
    if (isDuplicate(e)) return res.status(409).json({ error: "Event code already exists" });
    throw e;
  }
});

// Delete an event (admin only).
eventsRouter.delete("/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const existing = await prisma.event.findUnique({ where: { id } });
  if (!existing) return res.status(404).json({ error: "Event not found" });
  await prisma.event.delete({ where: { id } });
  return res.status(204).send();
});