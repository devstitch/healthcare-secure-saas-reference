import { PrismaClient } from "@prisma/client";
const p = new PrismaClient();
const u = await p.user.findMany({ select: { email: true, role: true, isActive: true } });
console.log("count", u.length);
for (const x of u) console.log(x.email, x.role, x.isActive);
await p.$disconnect();
