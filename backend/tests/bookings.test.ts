import { request, app, createUserWithToken, eventBody } from "./helpers";
import { prisma } from "../src/prisma";

const day = 24 * 3600 * 1000;
let adminToken: string;
let aliceToken: string;
let bobToken: string;

const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

// Creates an event directly in the DB and returns it.
async function makeEvent(code: string, overrides: Record<string, unknown> = {}) {
  const body = eventBody({ code, ...overrides }) as any;
  return prisma.event.create({ data: { ...body, dateTime: new Date(body.dateTime) } });
}

const seatsOf = async (id: number) =>
  (await prisma.event.findUnique({ where: { id } }))!.seatsAvailable;

const book = (token: string, eventId: number, tickets: unknown) =>
  request(app).post(`/api/events/${eventId}/book`).set(auth(token)).send({ tickets });

beforeAll(async () => {
  adminToken = (await createUserWithToken("badmin@example.com", "ADMIN")).token;
  aliceToken = (await createUserWithToken("alice@example.com")).token;
  bobToken = (await createUserWithToken("bob@example.com")).token;
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("POST /api/events/:id/book", () => {
  it("requires a token", async () => {
    const e = await makeEvent("B-AUTH");
    const res = await request(app).post(`/api/events/${e.id}/book`).send({ tickets: 1 });
    expect(res.status).toBe(401);
  });

  it("books tickets, reduces seats and stores total price", async () => {
    const e = await makeEvent("B-OK", { price: 250, seatsAvailable: 10 });
    const res = await book(aliceToken, e.id, 3);
    expect(res.status).toBe(201);
    expect(res.body.tickets).toBe(3);
    expect(res.body.totalPrice).toBe(750);
    expect(res.body.status).toBe("CONFIRMED");
    expect(res.body.bookedAt).toBeDefined();
    expect(await seatsOf(e.id)).toBe(7);
  });

  it("uses the price at the time of booking even if it changes later", async () => {
    const e = await makeEvent("B-PRICE", { price: 100, seatsAvailable: 10 });
    const res = await book(aliceToken, e.id, 2);
    await prisma.event.update({ where: { id: e.id }, data: { price: 999 } });
    const stored = await prisma.booking.findUnique({ where: { id: res.body.id } });
    expect(stored!.totalPrice).toBe(200);
  });

  it.each([[0], [-1], [1.5], ["abc"], [null]])(
    "rejects invalid ticket count %p with 400 and leaves seats unchanged",
    async (bad) => {
      const e = await makeEvent(`B-BAD-${String(bad)}`, { seatsAvailable: 10 });
      const res = await book(aliceToken, e.id, bad);
      expect(res.status).toBe(400);
      expect(res.body.error).toBeDefined();
      expect(await seatsOf(e.id)).toBe(10);
    }
  );

  it("rejects a missing tickets field with 400", async () => {
    const e = await makeEvent("B-MISSING", { seatsAvailable: 10 });
    const res = await request(app).post(`/api/events/${e.id}/book`).set(auth(aliceToken)).send({});
    expect(res.status).toBe(400);
  });

  it("rejects more tickets than seats available with 409", async () => {
    const e = await makeEvent("B-OVER", { seatsAvailable: 2 });
    const res = await book(aliceToken, e.id, 3);
    expect(res.status).toBe(409);
    expect(await seatsOf(e.id)).toBe(2);
  });

  it("rejects booking a sold-out event with 409", async () => {
    const e = await makeEvent("B-SOLD", { seatsAvailable: 0 });
    const res = await book(aliceToken, e.id, 1);
    expect(res.status).toBe(409);
  });

  it("rejects booking an event that already started with 400", async () => {
    const e = await makeEvent("B-PAST", {
      seatsAvailable: 10,
      dateTime: new Date(Date.now() - day).toISOString(),
    });
    const res = await book(aliceToken, e.id, 1);
    expect(res.status).toBe(400);
    expect(await seatsOf(e.id)).toBe(10);
  });

  it("returns 404 for an unknown event", async () => {
    const res = await book(aliceToken, 999999, 1);
    expect(res.status).toBe(404);
  });

  it("never oversells when many bookings arrive at once", async () => {
    const e = await makeEvent("B-RACE", { seatsAvailable: 5 });
    const results = await Promise.all(
      Array.from({ length: 10 }, () => book(aliceToken, e.id, 1))
    );
    const ok = results.filter((r) => r.status === 201).length;
    expect(ok).toBe(5);
    expect(await seatsOf(e.id)).toBe(0);
  });
});

describe("GET /api/bookings/me", () => {
  it("lists only the logged-in user's bookings", async () => {
    const e = await makeEvent("B-ME", { seatsAvailable: 10 });
    await book(aliceToken, e.id, 1);
    await book(bobToken, e.id, 2);

    const res = await request(app).get("/api/bookings/me").set(auth(bobToken));
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
    expect(res.body.every((b: any) => b.tickets === 2 || b.event.code !== "B-ME")).toBe(true);
    const mine = res.body.filter((b: any) => b.event.code === "B-ME");
    expect(mine).toHaveLength(1);
    expect(mine[0].event.name).toBeDefined();
  });

  it("requires a token", async () => {
    const res = await request(app).get("/api/bookings/me");
    expect(res.status).toBe(401);
  });
});

describe("POST /api/bookings/:id/cancel", () => {
  it("cancels own booking and returns seats", async () => {
    const e = await makeEvent("C-OK", { seatsAvailable: 10 });
    const b = await book(aliceToken, e.id, 4);
    expect(await seatsOf(e.id)).toBe(6);

    const res = await request(app).post(`/api/bookings/${b.body.id}/cancel`).set(auth(aliceToken));
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("CANCELLED");
    expect(await seatsOf(e.id)).toBe(10);
  });

  it("rejects cancelling someone else's booking with 403", async () => {
    const e = await makeEvent("C-OTHER", { seatsAvailable: 10 });
    const b = await book(aliceToken, e.id, 1);
    const res = await request(app).post(`/api/bookings/${b.body.id}/cancel`).set(auth(bobToken));
    expect(res.status).toBe(403);
    expect(await seatsOf(e.id)).toBe(9);
  });

  it("rejects cancelling twice with 409 and does not return seats twice", async () => {
    const e = await makeEvent("C-TWICE", { seatsAvailable: 10 });
    const b = await book(aliceToken, e.id, 2);
    await request(app).post(`/api/bookings/${b.body.id}/cancel`).set(auth(aliceToken));
    const res = await request(app).post(`/api/bookings/${b.body.id}/cancel`).set(auth(aliceToken));
    expect(res.status).toBe(409);
    expect(await seatsOf(e.id)).toBe(10);
  });

  it("rejects cancelling after the event has started with 400", async () => {
    const e = await makeEvent("C-STARTED", { seatsAvailable: 10 });
    const b = await book(aliceToken, e.id, 1);
    await prisma.event.update({
      where: { id: e.id },
      data: { dateTime: new Date(Date.now() - 1000) },
    });
    const res = await request(app).post(`/api/bookings/${b.body.id}/cancel`).set(auth(aliceToken));
    expect(res.status).toBe(400);
    const stored = await prisma.booking.findUnique({ where: { id: b.body.id } });
    expect(stored!.status).toBe("CONFIRMED");
  });

  it("returns 404 for an unknown booking", async () => {
    const res = await request(app).post("/api/bookings/999999/cancel").set(auth(aliceToken));
    expect(res.status).toBe(404);
  });
});

describe("POST /api/events/:id/add-seats", () => {
  it("lets an admin add seats", async () => {
    const e = await makeEvent("A-OK", { seatsAvailable: 10 });
    const res = await request(app)
      .post(`/api/events/${e.id}/add-seats`)
      .set(auth(adminToken))
      .send({ seats: 50 });
    expect(res.status).toBe(200);
    expect(res.body.seatsAvailable).toBe(60);
  });

  it("rejects a normal user with 403", async () => {
    const e = await makeEvent("A-USER", { seatsAvailable: 10 });
    const res = await request(app)
      .post(`/api/events/${e.id}/add-seats`)
      .set(auth(aliceToken))
      .send({ seats: 5 });
    expect(res.status).toBe(403);
    expect(await seatsOf(e.id)).toBe(10);
  });

  it.each([[0], [-5], [2.5], ["x"]])("rejects invalid seats %p with 400", async (bad) => {
    const e = await makeEvent(`A-BAD-${String(bad)}`, { seatsAvailable: 10 });
    const res = await request(app)
      .post(`/api/events/${e.id}/add-seats`)
      .set(auth(adminToken))
      .send({ seats: bad });
    expect(res.status).toBe(400);
    expect(await seatsOf(e.id)).toBe(10);
  });

  it("returns 404 for an unknown event", async () => {
    const res = await request(app)
      .post("/api/events/999999/add-seats")
      .set(auth(adminToken))
      .send({ seats: 5 });
    expect(res.status).toBe(404);
  });
});