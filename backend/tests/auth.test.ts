import request from "supertest";
import { app } from "../src/app";

const newUser = { name: "Asha", email: "asha@example.com", password: "secret123" };

describe("POST /api/auth/register", () => {
  it("registers a new user and never returns the password", async () => {
    const res = await request(app).post("/api/auth/register").send(newUser);

    expect(res.status).toBe(201);
    expect(res.body.user.email).toBe("asha@example.com");
    expect(res.body.user.role).toBe("USER");
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.user.password).toBeUndefined();
  });

  it("rejects a duplicate email with 409", async () => {
    const res = await request(app).post("/api/auth/register").send(newUser);

    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/already/i);
  });

  it("rejects invalid data with 400", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ name: "", email: "not-an-email", password: "123" });

    expect(res.status).toBe(400);
  });
});