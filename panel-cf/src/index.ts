import { Hono } from "hono";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";
import type { Env } from "./types.js";
import { requireAuth, requireAdmin, requireInit } from "./middleware/auth.js";
import authRoutes from "./routes/auth.js";
import serverRoutes from "./routes/servers.js";
import agentRoutes from "./routes/agent.js";
import detectRoutes from "./routes/detect.js";
import ddnsRoutes from "./routes/ddns.js";
import serviceRoutes from "./routes/services.js";
import publicRoutes from "./routes/public.js";
import configRoutes from "./routes/config.js";
export { TerminalDO } from "./durable/terminal.js";
export { FileDO } from "./durable/file.js";

const app = new Hono<{ Bindings: Env }>();

app.use("*", cors({ origin: "*", allowMethods: ["GET","POST","PUT","DELETE","OPTIONS"], allowHeaders: ["Authorization","Content-Type"] }));
app.use("*", secureHeaders());

// Public routes (no auth)
app.get("/api/status", c => c.json({ ok: true, version: "1.0.0" }));
app.route("/api/auth", authRoutes);
app.route("/api/public", publicRoutes);
app.route("/api/agent", agentRoutes);

// Protected routes
app.use("/api/auth/me", requireAuth);
app.use("/api/auth/totp/*", requireAuth);
app.use("/api/auth/me", requireAuth);

app.use("/api/servers/*", requireInit, requireAuth);
app.use("/api/detect/*", requireInit, requireAuth);
app.use("/api/ddns/*", requireInit, requireAuth);
app.use("/api/config/*", requireInit, requireAdmin);
app.use("/api/services/*", requireInit, requireAuth);

app.route("/api/servers", serverRoutes);
app.route("/api/detect", detectRoutes);
app.route("/api/ddns", ddnsRoutes);
app.route("/api/config", configRoutes);
app.route("/api/services", serviceRoutes);

// Fallback: serve static assets (panel-ui build)
app.get("*", async (c) => {
  return (c.env as unknown as { ASSETS: Fetcher }).ASSETS.fetch(c.req.raw);
});

// CF scheduled trigger: probe active servers, update offline status
export default {
  fetch: app.fetch,
  async scheduled(_event: ScheduledEvent, env: Env, _ctx: ExecutionContext) {
    const servers = await env.DB.prepare(
      "SELECT * FROM server WHERE mode != 'passive'"
    ).all<{ id: string; mode: string; probe_host: string; probe_port: number; last_report_at: number }>();

    for (const s of servers.results) {
      const now = Math.floor(Date.now() / 1000);
      let status: "online" | "offline" = "offline";
      try {
        if (s.mode === "active_http") {
          const r = await fetch(s.probe_host, { signal: AbortSignal.timeout(5000) });
          if (r.ok) status = "online";
        }
      } catch {}
      await env.DB.prepare("UPDATE server SET status=?,last_probe_at=?,updated_at=unixepoch() WHERE id=?")
        .bind(status, now, s.id).run();
    }
    // Mark passive servers offline if no report in 3x update_interval
    await env.DB.prepare(
      "UPDATE server SET status='offline',updated_at=unixepoch() WHERE mode='passive' AND status='online' AND last_report_at < unixepoch()-update_interval*3"
    ).run();
  }
};
