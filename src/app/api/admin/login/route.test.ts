import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/auth/server", () => ({ auth: () => ({ api: {} }) }));
vi.mock("@/lib/auth/users", () => ({ findUserByEmail: vi.fn(async () => null) }));
vi.mock("@/lib/auth/password", () => ({ verifyPassword: vi.fn(async () => false) }));
vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/auth/cookies", () => ({ withAuthCookies: (_: Response, out: Response) => out }));
vi.mock("@/lib/admin/platform-admins", () => ({ ADMIN_LOGIN_HEADER: "x-admin-login", adminLoginMark: () => "m" }));

const { POST } = await import("./route");

const attempt = (email: string, ip: string) =>
  POST(new NextRequest("http://localhost/api/admin/login", {
    method: "POST",
    headers: { "content-type": "application/json", "x-real-ip": ip },
    body: JSON.stringify({ username: email, password: "wrong" }),
  }));

describe("admin login brute-force brake", () => {
  it("blocks the 6th attempt on one email, even from other IPs", async () => {
    for (let i = 0; i < 5; i++) expect((await attempt("boss@example.com", `10.0.0.${i}`)).status).toBe(401);
    const res = await attempt("boss@example.com", "10.0.0.99");
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("Retry-After"))).toBeGreaterThan(0);
  });

  it("blocks one IP after 20 attempts across emails", async () => {
    for (let i = 0; i < 20; i++) expect((await attempt(`u${i}@example.com`, "10.1.1.1")).status).toBe(401);
    expect((await attempt("other@example.com", "10.1.1.1")).status).toBe(429);
  });
});
