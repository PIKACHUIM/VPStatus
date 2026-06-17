import { Hono } from "hono";
import type { Env, Server, ServerMode } from "../types.js";
import { listServers, getServer, createServer, updateServer, deleteServer, getConfig } from "../db/queries.js";
import { encrypt, decrypt, randomBase64 } from "../utils/crypto.js";

const servers = new Hono<{ Bindings: Env }>();

// GET /api/servers
servers.get("/", async (c) => {
  const rows = await listServers(c.env.DB);
  return c.json(rows.map(sanitize));
});

// GET /api/servers/:id
servers.get("/:id", async (c) => {
  const s = await getServer(c.env.DB, c.req.param("id"));
  if (!s) return c.json({ error: "Not found" }, 404);
  return c.json(sanitize(s));
});

// POST /api/servers
servers.post("/", async (c) => {
  const cfg = await getConfig(c.env.DB);
  const body = await c.req.json<Partial<Server> & { mode: ServerMode }>();
  if (!body.name || !body.mode) return c.json({ error: "name and mode required" }, 400);
  const id = crypto.randomUUID();
  const password = body.ssh_password && cfg.encryptionKey
    ? await encrypt(body.ssh_password, cfg.encryptionKey) : undefined;
  await createServer(c.env.DB, {
    ...body, id,
    ssh_password: password,
    update_interval: body.update_interval ?? 60,
    status: "unknown",
    created_at: Math.floor(Date.now() / 1000),
    updated_at: Math.floor(Date.now() / 1000),
  } as Server);
  return c.json({ id }, 201);
});

// PUT /api/servers/:id
servers.put("/:id", async (c) => {
  const id = c.req.param("id");
  const cfg = await getConfig(c.env.DB);
  const body = await c.req.json<Partial<Server>>();
  if (body.ssh_password && cfg.encryptionKey) {
    body.ssh_password = await encrypt(body.ssh_password, cfg.encryptionKey);
  }
  await updateServer(c.env.DB, id, body);
  return c.json({ ok: true });
});

// DELETE /api/servers/:id
servers.delete("/:id", async (c) => {
  await c.env.DB.prepare("DELETE FROM server WHERE id=?").bind(c.req.param("id")).run();
  return c.json({ ok: true });
});

// GET /api/servers/registration-key
servers.get("/registration-key", async (c) => {
  const cfg = await getConfig(c.env.DB);
  return c.json({ key: cfg.registrationKey });
});

// POST /api/servers/regenerate-key
servers.post("/regenerate-key", async (c) => {
  const key = randomBase64(24);
  await c.env.DB.prepare("INSERT INTO config(key,value,updated_at) VALUES('registrationKey',?,unixepoch()) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at").bind(JSON.stringify(key)).run();
  return c.json({ key });
});

// POST /api/servers/:id/test-connection
servers.post("/:id/test-connection", async (c) => {
  const s = await getServer(c.env.DB, c.req.param("id"));
  if (!s) return c.json({ error: "Not found" }, 404);
  // TCP probe via fetch (CF supports TCP connect via Durable Objects but basic test here)
  const start = Date.now();
  try {
    if (s.mode === "active_http") {
      const r = await fetch(s.probe_host!, { signal: AbortSignal.timeout(5000) });
      return c.json({ ok: true, latency: Date.now() - start, status: r.status });
    }
    return c.json({ ok: false, error: "Test only supported for HTTP mode in CF" });
  } catch (e) {
    return c.json({ ok: false, error: String(e), latency: Date.now() - start });
  }
});

function sanitize(s: Server) {
  const { ssh_password, ...rest } = s;
  return { ...rest, hasPassword: !!ssh_password };
}

export default servers;
