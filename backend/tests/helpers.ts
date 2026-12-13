import request from "supertest";
import { app } from "../src/app";
import { prisma } from "../src/prisma";
import { signToken } from "../src/auth/token";

// Creates a user (optionally ADMIN) directly in the DB and returns a valid token.
export async function createUserWithToken(email: string, role: "USER" | "ADMIN" = "USER") {
  const user = await prisma.user.create({
    data: { name: email.split("@")[0], email, passwordHash: "not-used", role },
  });
  const token = signToken({ userId: user.id, role: user.role });
  return { user, token };
}

// A valid event body; override any field per test.
export function eventBody(overrides: Record<string, unknown> = {}) {
  return {
    code: "EVT-001",
    name: "Rock Night",
    venue: "City Arena",
    category: "concert",
    dateTime: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString(),
    price: 500,
    seatsAvailable: 100,
    ...overrides,
  };
}

export { request, app };