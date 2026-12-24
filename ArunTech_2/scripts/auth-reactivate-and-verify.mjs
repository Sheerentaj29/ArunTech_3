// Auth reliability verification (run with the dev server up, cwd = project root):
//   node scripts/auth-reactivate-and-verify.mjs
// 1) Reactivates soft-deactivated password accounts (active=0, status ACTIVE,
//    passwordSet=1) — user credentials (email / hash / role) are NOT touched.
// 2) Creates a TEMPORARY self-test account, logs in over real HTTP to prove
//    the full success path (bcrypt verify + session cookie), then removes it.
// 3) Sends a deliberately wrong password for a real reactivated account and
//    asserts the server answers 401 "incorrect_password" — proving the
//    account is now authenticatable (no more 403 "Account disabled").
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { resolve } from "node:path";

const dbUrl = "file:" + resolve(process.cwd(), "db/custom.db");
const db = new PrismaClient({ datasources: { db: { url: dbUrl } } });

const mask = (e) => (e.length > 6 ? e.slice(0, 3) + "***" + e.slice(e.indexOf("@")) : e);

try {
  // ── 1. Reactivate soft-disabled password accounts (credentials untouched) ──
  const r = await db.user.updateMany({
    where: { active: false, accountStatus: "ACTIVE", passwordSet: true },
    data: { active: true },
  });
  console.log(`[1] reactivated soft-disabled accounts: ${r.count}`);

  // ── 2. Temporary self-test account → real HTTP login ──
  const email = "auth-selftest@inspections.demo";
  await db.user.deleteMany({ where: { email } }); // remove leftovers of previous self-test runs only
  const tmp = await db.user.create({
    data: {
      email,
      name: "Auth Self-Test",
      passwordHash: await bcrypt.hash("SelfTest#2026", 12),
      role: "EMPLOYEE",
      active: true,
      accountStatus: "ACTIVE",
      passwordSet: true,
    },
  });
  const res = await fetch("http://localhost:3000/api/auth", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: "SelfTest#2026" }),
  });
  const okBody = await res.json().catch(() => ({}));
  console.log(`[2] temp-account HTTP login: status=${res.status} cookie=${res.headers.get("set-cookie") ? "set" : "MISSING"} name=${okBody?.name ?? "-"} role=${okBody?.role ?? "-"}`);

  // ── 3. Wrong password on a real reactivated account → 401 incorrect_password ──
  const real = await db.user.findFirst({
    where: { active: true, role: "EMPLOYEE", passwordSet: true, email: { not: email } },
    orderBy: { createdAt: "asc" },
  });
  const res2 = await fetch("http://localhost:3000/api/auth", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: real.email, password: "definitely-wrong-xyz" }),
  });
  const j2 = await res2.json().catch(() => ({}));
  console.log(`[3] real account ${mask(real.email)} wrong-password probe: status=${res2.status} code=${j2?.code ?? "-"}`);
  const pass = res.status === 200 && res.headers.get("set-cookie") && res2.status === 401 && j2?.code === "incorrect_password";
  console.log(pass ? "AUTH VERIFY: PASS" : "AUTH VERIFY: FAIL");

  // ── 4. Remove ONLY the temporary self-test account ──
  await db.user.delete({ where: { id: tmp.id } });
  console.log("[4] temp self-test account removed; all existing accounts untouched");
  if (!pass) process.exit(1);
} finally {
  await db.$disconnect();
}
