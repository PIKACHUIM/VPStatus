import { Hono } from "hono";
import type { Env } from "../types.js";
import { listServers, getServer, getConfig } from "../db/queries.js";

const pub = new Hono<{ Bindings: Env }>();

// GET /api/public/servers
pub.get("/servers", async (c) => {
  const cfg = await getConfig(c.env.DB);
  if (!cfg.publicDashboard) {
    const auth = c.req.header("Authorization");
    if (!auth) return c.json({ error: "Unauthorized" }, 401);
  }
  const servers = await listServers(c.env.DB);
  return c.json(servers.map(s => {
    const { ssh_password, public_key, registration_token, ...safe } = s;
    return safe;
  }));
});

// GET /api/public/servers/:id
pub.get("/servers/:id", async (c) => {
  const cfg = await getConfig(c.env.DB);
  if (!cfg.publicDashboard) {
    const auth = c.req.header("Authorization");
    if (!auth) return c.json({ error: "Unauthorized" }, 401);
  }
  const s = await getServer(c.env.DB, c.req.param("id"));
  if (!s) return c.json({ error: "Not found" }, 404);
  const { ssh_password, public_key, registration_token, ...safe } = s;
  return c.json(safe);
});

export default pub;
