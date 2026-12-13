import request from "supertest";
import { app } from "../src/app";
import { prisma } from "../src/prisma";

const user = { name: "Ravi", email: "ravi@example.com", password: "secret123" };

beforeAll(async () => {
  await request(app).post("/api/auth/register").send(user);
});

describe("POST /api/auth/login", () => {
  it("returns a JWT and the user for valid credentials", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: user.email, password: user.password });

    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe("string");
    expect(res.body.user.email).toBe(user.email);
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  it("rejects a wrong password with 401", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: user.email, password: "wrong-password" });

    expect(res.status).toBe(401);
  });

  it("rejects an unknown email with 401", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "nobody@example.com", password: "secret123" });

    expect(res.status).toBe(401);
  });
});

afterAll(async () => {
  await prisma.$disconnect();
});