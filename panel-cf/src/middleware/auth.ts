import { Context, Next } from "hono";
import { verifyJWT } from "../utils/jwt.js";
import type { Env } from "../types.js";
import { getConfig } from "../db/queries.js";

export async function requireAuth(c: Context<{ Bindings: Env }>, next: Next) {
  const authHeader = c.req.header("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  const token = authHeader.slice(7);
  const cfg = await getConfig(c.env.DB);
  if (!cfg.jwtSecret) return c.json({ error: "Not initialized" }, 503);
  const payload = await verifyJWT(token, cfg.jwtSecret);
  if (!payload) return c.json({ error: "Invalid token" }, 401);
  c.set("jwtPayload", payload);
  return next();
}

export async function requireAdmin(c: Context<{ Bindings: Env }>, next: Next) {
  await requireAuth(c, async () => {});
  const payload = c.get("jwtPayload");
  if (!payload || payload.role !== "admin") {
    return c.json({ error: "Forbidden" }, 403);
  }
  return next();
}

export async function requireInit(c: Context<{ Bindings: Env }>, next: Next) {
  const cfg = await getConfig(c.env.DB);
  if (!cfg.initialized) {
    return c.json({ error: "Not initialized", code: "SETUP_REQUIRED" }, 503);
  }
  return next();
}
