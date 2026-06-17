import { Hono } from "hono";
import type { Env, Metrics } from "../types.js";
import { getConfig, updateServer, getServer, listServers } from "../db/queries.js";
import { verifyJWT, signJWT } from "../utils/jwt.js";

const agent = new Hono<{ Bindings: Env }>();

// POST /api/agent/register  (auto-register with registration key)
agent.post("/register", async (c) => {
  const cfg = await getConfig(c.env.DB);
  const { registrationKey, hostname, os_type, os_name, kernel } = await c.req.json<{
    registrationKey: string; hostname?: string; os_type?: string; os_name?: string; kernel?: string;
  }>();
  if (registrationKey !== cfg.registrationKey) {
    return c.json({ error: "Invalid registration key" }, 401);
  }
  const id = crypto.randomUUID();
  // Generate a keypair: use JWT sub=id as the agent identity, signed with a per-agent secret
  const agentSecret = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));
  await c.env.DB.prepare(
    "INSERT INTO server(id,name,mode,public_key,status,hostname,os_type,os_name,kernel,update_interval) VALUES(?,?,?,?,?,?,?,?,?,?)"
  ).bind(id, hostname ?? id, "passive", agentSecret, "offline", hostname ?? null, os_type ?? null, os_name ?? null, kernel ?? null, 60).run();
  const token = await signJWT({ sub: id, role: "agent", iat: Math.floor(Date.now()/1000), exp: 99999999999 }, agentSecret);
  return c.json({ serverId: id, token });
});

// POST /api/agent/report  (JWT in Authorization, signed with agent secret stored as public_key)
agent.post("/report", async (c) => {
  const authHeader = c.req.header("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return c.json({ error: "Unauthorized" }, 401);
  const token = authHeader.slice(7);
  // Extract server id from unverified payload first
  const [, body] = token.split(".");
  let serverId: string;
  try {
    serverId = JSON.parse(atob(body.replace(/-/g,"+").replace(/_/g,"/"))).sub;
  } catch { return c.json({ error: "Bad token" }, 401); }

  const server = await getServer(c.env.DB, serverId);
  if (!server?.public_key) return c.json({ error: "Server not found" }, 404);
  const payload = await verifyJWT(token, server.public_key);
  if (!payload) return c.json({ error: "Invalid token" }, 401);

  const body2 = await c.req.json<{
    metrics: Metrics;
    hostname?: string; os_type?: string; os_name?: string; kernel?: string; reported_ip?: string;
  }>();

  // Push metrics into history (max 1440)
  const histRaw = server.metrics_history ?? "[]";
  const hist: Metrics[] = JSON.parse(histRaw);
  hist.push({ ...body2.metrics, ts: Math.floor(Date.now() / 1000) });
  if (hist.length > 1440) hist.splice(0, hist.length - 1440);

  await updateServer(c.env.DB, serverId, {
    status: "online",
    last_report_at: Math.floor(Date.now() / 1000),
    metrics_current: JSON.stringify(body2.metrics),
    metrics_history: JSON.stringify(hist),
    hostname: body2.hostname ?? server.hostname,
    os_type: body2.os_type ?? server.os_type,
    os_name: body2.os_name ?? server.os_name,
    kernel: body2.kernel ?? server.kernel,
    reported_ip: body2.reported_ip ?? server.reported_ip,
  });

  // Cache in KV for fast dashboard reads
  await c.env.KV.put(`server:${serverId}:metrics`, JSON.stringify(body2.metrics), { expirationTtl: 300 });

  // Return any pending commands
  const cmds = await c.env.KV.get(`server:${serverId}:commands`, "json") ?? [];
  await c.env.KV.delete(`server:${serverId}:commands`);
  return c.json({ commands: cmds });
});

// GET /api/agent/commands (polling - same auth as report)
agent.get("/commands", async (c) => {
  const authHeader = c.req.header("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return c.json({ error: "Unauthorized" }, 401);
  const token = authHeader.slice(7);
  const [, body] = token.split(".");
  let serverId: string;
  try { serverId = JSON.parse(atob(body.replace(/-/g,"+").replace(/_/g,"/"))).sub; }
  catch { return c.json({ error: "Bad token" }, 401); }
  const server = await getServer(c.env.DB, serverId);
  if (!server?.public_key) return c.json({ error: "Not found" }, 404);
  const payload = await verifyJWT(token, server.public_key);
  if (!payload) return c.json({ error: "Invalid token" }, 401);
  const cmds = await c.env.KV.get(`server:${serverId}:commands`, "json") ?? [];
  await c.env.KV.delete(`server:${serverId}:commands`);
  return c.json({ commands: cmds });
});

// POST /api/agent/command-result
agent.post("/command-result", async (c) => {
  const authHeader = c.req.header("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return c.json({ error: "Unauthorized" }, 401);
  const token = authHeader.slice(7);
  const [, body] = token.split(".");
  let serverId: string;
  try { serverId = JSON.parse(atob(body.replace(/-/g,"+").replace(/_/g,"/"))).sub; }
  catch { return c.json({ error: "Bad token" }, 401); }
  const server = await getServer(c.env.DB, serverId);
  if (!server?.public_key) return c.json({ error: "Not found" }, 404);
  const payload = await verifyJWT(token, server.public_key);
  if (!payload) return c.json({ error: "Invalid token" }, 401);
  const result = await c.req.json();
  // Store result in KV so the waiting panel request can retrieve it
  await c.env.KV.put(`cmd-result:${result.id}`, JSON.stringify(result), { expirationTtl: 60 });
  return c.json({ ok: true });
});

// Internal helper: enqueue a command to a server (used by service routes)
export async function enqueueCommand(kv: KVNamespace, serverId: string, cmd: object): Promise<string> {
  const cmdId = crypto.randomUUID();
  const existing = await kv.get<object[]>(`server:${serverId}:commands`, "json") ?? [];
  existing.push({ ...cmd, id: cmdId, created_at: Math.floor(Date.now() / 1000) });
  await kv.put(`server:${serverId}:commands`, JSON.stringify(existing), { expirationTtl: 120 });
  return cmdId;
}

export default agent;
