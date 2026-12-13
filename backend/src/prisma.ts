import { PrismaClient } from "@prisma/client";

// Single shared database client for the whole app.
export const prisma = new PrismaClient();
