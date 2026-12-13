import { prisma } from "../src/prisma";

// Runs before every test file so tests never see each other's data.
beforeAll(async () => {
  await prisma.booking.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();
});

afterAll(async () => {
  await prisma.$disconnect();
});