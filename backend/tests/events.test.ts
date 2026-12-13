import { request, app, createUserWithToken, eventBody } from "./helpers";
import { prisma } from "../src/prisma";

let adminToken: string;
let userToken: string;

beforeAll(async () => {
  adminToken = (await createUserWithToken("admin@example.com", "ADMIN")).token;
  userToken = (await createUserWithToken("user@example.com", "USER")).token;
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("POST /api/events", () => {
  it("rejects requests without a token with 401", async () => {
    const res = await request(app).post("/api/events").send(eventBody());
    expect(res.status).toBe(401);
  });

  it("rejects a normal user with 403", async () => {
    const res = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${userToken}`)
      .send(eventBody());
    expect(res.status).toBe(403);
  });

  it("lets an admin create an event", async () => {
    const res = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(eventBody());
    expect(res.status).toBe(201);
    expect(res.body.code).toBe("EVT-001");
    expect(res.body.seatsAvailable).toBe(100);
  });

  it("rejects a duplicate event code with 409", async () => {
    const res = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(eventBody({ name: "Another show" }));
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/code/i);
  });

  it("rejects invalid data with 400", async () => {
    const res = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(eventBody({ code: "EVT-002", price: -5, seatsAvailable: -1 }));
    expect(res.status).toBe(400);
  });
});

describe("GET /api/events", () => {
  it("lists upcoming events only, for a logged-in user", async () => {
    await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(
        eventBody({
          code: "EVT-PAST",
          name: "Old show",
          dateTime: new Date(Date.now() - 24 * 3600 * 1000).toISOString(),
        })
      );

    const res = await request(app)
      .get("/api/events")
      .set("Authorization", `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    const codes = res.body.map((e: { code: string }) => e.code);
    expect(codes).toContain("EVT-001");
    expect(codes).not.toContain("EVT-PAST");
  });

  it("requires a token", async () => {
    const res = await request(app).get("/api/events");
    expect(res.status).toBe(401);
  });
});

describe("PUT /api/events/:id", () => {
  it("lets an admin update an event", async () => {
    const event = await prisma.event.findUnique({ where: { code: "EVT-001" } });
    const res = await request(app)
      .put(`/api/events/${event!.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Rock Night Reloaded", price: 650 });
    expect(res.status).toBe(200);
    expect(res.body.name).toBe("Rock Night Reloaded");
    expect(res.body.price).toBe(650);
  });

  it("rejects changing the code to one that already exists with 409", async () => {
    const event = await prisma.event.findUnique({ where: { code: "EVT-001" } });
    const res = await request(app)
      .put(`/api/events/${event!.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ code: "EVT-PAST" });
    expect(res.status).toBe(409);
  });

  it("rejects a normal user with 403", async () => {
    const event = await prisma.event.findUnique({ where: { code: "EVT-001" } });
    const res = await request(app)
      .put(`/api/events/${event!.id}`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ name: "Hacked" });
    expect(res.status).toBe(403);
  });

  it("returns 404 for an unknown event", async () => {
    const res = await request(app)
      .put("/api/events/999999")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Nope" });
    expect(res.status).toBe(404);
  });
});

describe("DELETE /api/events/:id", () => {
  it("rejects a normal user with 403", async () => {
    const event = await prisma.event.findUnique({ where: { code: "EVT-PAST" } });
    const res = await request(app)
      .delete(`/api/events/${event!.id}`)
      .set("Authorization", `Bearer ${userToken}`);
    expect(res.status).toBe(403);
  });

  it("lets an admin delete an event", async () => {
    const event = await prisma.event.findUnique({ where: { code: "EVT-PAST" } });
    const res = await request(app)
      .delete(`/api/events/${event!.id}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(204);
    expect(await prisma.event.findUnique({ where: { code: "EVT-PAST" } })).toBeNull();
  });
});