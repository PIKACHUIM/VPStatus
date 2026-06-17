import { Hono } from "hono";
import type { Env } from "../types.js";
import { getConfig, setConfig } from "../db/queries.js";

const cfg = new Hono<{ Bindings: Env }>();

cfg.get("/", async (c) => {
  const config = await getConfig(c.env.DB);
  // Never expose secrets
  const { jwtSecret, encryptionKey, ...safe } = config;
  return c.json(safe);
});

cfg.put("/", async (c) => {
  const body = await c.req.json<Record<string, unknown>>();
  const allowed = ["publicDashboard", "siteName"];
  for (const key of allowed) {
    if (key in body) await setConfig(c.env.DB, key, body[key]);
  }
  return c.json({ ok: true });
});

// GET /api/config/users  (admin only)
cfg.get("/users", async (c) => {
  const rows = await c.env.DB.prepare("SELECT id,username,email,role,totp_enabled,created_at,last_login_at FROM tenant").all();
  return c.json(rows.results);
});

cfg.post("/users", async (c) => {
  const { username, password, email, role } = await c.req.json<{ username: string; password: string; email?: string; role?: string }>();
  if (!username || !password || password.length < 8) return c.json({ error: "Invalid input" }, 400);
  const { hashPassword } = await import("../utils/crypto.js");
  const hash = await hashPassword(password);
  const id = crypto.randomUUID();
  await c.env.DB.prepare("INSERT INTO tenant(id,username,email,password_hash,role) VALUES(?,?,?,?,?)").bind(id, username, email ?? null, hash, role ?? "viewer").run();
  return c.json({ id }, 201);
});

cfg.delete("/users/:id", async (c) => {
  const me = c.get("jwtPayload");
  if (me.sub === c.req.param("id")) return c.json({ error: "Cannot delete yourself" }, 400);
  await c.env.DB.prepare("DELETE FROM tenant WHERE id=?").bind(c.req.param("id")).run();
  return c.json({ ok: true });
});

export default cfg;
