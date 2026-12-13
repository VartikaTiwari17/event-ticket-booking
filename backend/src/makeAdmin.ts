import "dotenv/config";
import { prisma } from "./prisma";

// Usage: npx ts-node src/makeAdmin.ts someone@example.com
async function main() {
  const email = process.argv[2];
  if (!email) {
    console.log("Usage: npx ts-node src/makeAdmin.ts <email>");
    return;
  }
  const user = await prisma.user.update({ where: { email }, data: { role: "ADMIN" } });
  console.log(`${user.email} is now ADMIN`);
}

main()
  .catch((e) => console.error("Failed:", e.message))
  .finally(() => prisma.$disconnect());