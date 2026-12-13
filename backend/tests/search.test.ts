import { request, app, createUserWithToken, eventBody } from "./helpers";
import { prisma } from "../src/prisma";

let adminToken: string;
let userToken: string;
const day = 24 * 3600 * 1000;

beforeAll(async () => {
  adminToken = (await createUserWithToken("sadmin@example.com", "ADMIN")).token;
  userToken = (await createUserWithToken("suser@example.com", "USER")).token;

  const events = [
    eventBody({ code: "S-1", name: "Jazz Evening", venue: "Blue Hall", category: "concert", price: 300, dateTime: new Date(Date.now() + 2 * day).toISOString() }),
    eventBody({ code: "S-2", name: "Tech Summit", venue: "Expo Center", category: "conference", price: 1500, dateTime: new Date(Date.now() + 10 * day).toISOString() }),
    eventBody({ code: "S-3", name: "Cricket Final", venue: "Blue Hall", category: "sports", price: 800, dateTime: new Date(Date.now() + 20 * day).toISOString() }),
  ];
  for (const e of events) {
    await request(app).post("/api/events").set("Authorization", `Bearer ${adminToken}`).send(e);
  }
});

afterAll(async () => {
  await prisma.$disconnect();
});

const search = (qs: string) =>
  request(app).get(`/api/events/search?${qs}`).set("Authorization", `Bearer ${userToken}`);
const codes = (body: { code: string }[]) => body.map((e) => e.code).sort();

describe("GET /api/events/search", () => {
  it("requires a token", async () => {
    const res = await request(app).get("/api/events/search?name=jazz");
    expect(res.status).toBe(401);
  });

  it("searches by name (case-insensitive, partial)", async () => {
    const res = await search("name=jazz");
    expect(res.status).toBe(200);
    expect(codes(res.body)).toEqual(["S-1"]);
  });

  it("searches by venue", async () => {
    const res = await search("venue=blue");
    expect(codes(res.body)).toEqual(["S-1", "S-3"]);
  });

  it("filters by category", async () => {
    const res = await search("category=conference");
    expect(codes(res.body)).toEqual(["S-2"]);
  });

  it("filters by price range", async () => {
    const res = await search("minPrice=500&maxPrice=1000");
    expect(codes(res.body)).toEqual(["S-3"]);
  });

  it("filters by date range", async () => {
    const from = new Date(Date.now() + 5 * day).toISOString();
    const to = new Date(Date.now() + 15 * day).toISOString();
    const res = await search(`from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);
    expect(codes(res.body)).toEqual(["S-2"]);
  });

  it("combines filters", async () => {
    const res = await search("venue=blue&category=sports");
    expect(codes(res.body)).toEqual(["S-3"]);
  });

  it("returns 400 for an invalid price", async () => {
    const res = await search("minPrice=abc");
    expect(res.status).toBe(400);
  });
});