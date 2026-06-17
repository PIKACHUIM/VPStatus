import { Hono } from "hono";
import type { Env } from "../types.js";
import { getServer } from "../db/queries.js";
import { enqueueCommand } from "./agent.js";

const svc = new Hono<{ Bindings: Env }>();

// Helper: wait for command result from KV (poll up to 15s)
async function waitResult(kv: KVNamespace, cmdId: string, timeout = 15000): Promise<unknown> {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const r = await kv.get(`cmd-result:${cmdId}`, "json");
    if (r) { await kv.delete(`cmd-result:${cmdId}`); return r; }
    await new Promise(res => setTimeout(res, 500));
  }
  return { error: "Timeout waiting for agent response" };
}

async function dispatch(c: ReturnType<typeof svc.get>, type: string, payload?: unknown) {
  const { id } = c.req.param() as { id: string };
  const server = await getServer(c.env.DB, id);
  if (!server) return c.json({ error: "Not found" }, 404);
  if (server.status !== "online") return c.json({ error: "Server offline" }, 503);
  const cmdId = await enqueueCommand(c.env.KV, id, { type, payload: payload ?? {} });
  const result = await waitResult(c.env.KV, cmdId);
  return c.json(result);
}

// ── Firewall ──────────────────────────────────────────────────────────────────
svc.get("/:id/firewall", async c => dispatch(c, "firewall_list"));
svc.post("/:id/firewall", async c => dispatch(c, "firewall_add", await c.req.json()));
svc.delete("/:id/firewall/:rule", async c => dispatch(c, "firewall_del", { rule: c.req.param("rule") }));

// ── Scheduled Tasks ───────────────────────────────────────────────────────────
svc.get("/:id/tasks", async c => dispatch(c, "cron_list"));
svc.post("/:id/tasks", async c => dispatch(c, "cron_set", await c.req.json()));
svc.put("/:id/tasks/:tid", async c => dispatch(c, "cron_set", { ...await c.req.json(), tid: c.req.param("tid") }));
svc.delete("/:id/tasks/:tid", async c => dispatch(c, "cron_del", { tid: c.req.param("tid") }));

// ── Service Management ────────────────────────────────────────────────────────
svc.get("/:id/services", async c => dispatch(c, "service_list"));
svc.post("/:id/services/:name/action", async c =>
  dispatch(c, "service_action", { name: c.req.param("name"), ...await c.req.json() })
);

// ── File Management ───────────────────────────────────────────────────────────
svc.get("/:id/files", async c => dispatch(c, "file_list", { path: c.req.query("path") ?? "/" }));
svc.delete("/:id/files", async c => dispatch(c, "file_delete", { path: c.req.query("path") }));
svc.post("/:id/files/rename", async c => dispatch(c, "file_rename", await c.req.json()));

svc.post("/:id/files/upload", async c => {
  const { id } = c.req.param() as { id: string };
  const server = await getServer(c.env.DB, id);
  if (!server) return c.json({ error: "Not found" }, 404);
  if (server.status !== "online") return c.json({ error: "Server offline" }, 503);
  const formData = await c.req.formData();
  const file = formData.get("file") as File;
  const path = formData.get("path") as string;
  if (!file || !path) return c.json({ error: "Missing file or path" }, 400);
  const buf = await file.arrayBuffer();
  const content = btoa(String.fromCharCode(...new Uint8Array(buf)));
  const cmdId = await enqueueCommand(c.env.KV, id, { type: "file_write", payload: { path, content, encoding: "base64" } });
  return c.json(await waitResult(c.env.KV, cmdId));
});

svc.get("/:id/files/download", async c => {
  const { id } = c.req.param() as { id: string };
  const server = await getServer(c.env.DB, id);
  if (!server) return c.json({ error: "Not found" }, 404);
  const cmdId = await enqueueCommand(c.env.KV, id, { type: "file_read", payload: { path: c.req.query("path") } });
  const result = await waitResult(c.env.KV, cmdId) as { content?: string; error?: string };
  if (result.error) return c.json(result, 500);
  const bytes = Uint8Array.from(atob(result.content!), ch => ch.charCodeAt(0));
  return new Response(bytes, { headers: { "Content-Type": "application/octet-stream" } });
});

// ── Terminal (proxied via Durable Object) ─────────────────────────────────────
svc.get("/:id/terminal", async c => {
  const { id } = c.req.param() as { id: string };
  const server = await getServer(c.env.DB, id);
  if (!server) return c.json({ error: "Not found" }, 404);
  if (!c.req.header("Upgrade")) return c.json({ error: "WebSocket upgrade required" }, 426);
  const doId = c.env.TERMINAL_DO.idFromName(`terminal:${id}`);
  const stub = c.env.TERMINAL_DO.get(doId);
  return stub.fetch(c.req.raw);
});

export default svc;
