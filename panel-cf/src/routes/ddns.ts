import { Hono } from "hono";
import type { Env, DDNSAccount } from "../types.js";
import { listDDNS, upsertDDNS, deleteDDNS, getConfig } from "../db/queries.js";
import { encrypt, decrypt } from "../utils/crypto.js";

const ddns = new Hono<{ Bindings: Env }>();

ddns.get("/", async (c) => {
  const rows = await listDDNS(c.env.DB);
  return c.json(rows.map(r => ({ ...r, api_key: "***", api_secret: r.api_secret ? "***" : undefined })));
});

ddns.post("/", async (c) => {
  const cfg = await getConfig(c.env.DB);
  const body = await c.req.json<Omit<DDNSAccount, "id" | "created_at">>();
  if (!body.name || !body.platform || !body.main_domain || !body.api_key) return c.json({ error: "Missing fields" }, 400);
  const enc = cfg.encryptionKey!;
  const d: DDNSAccount = {
    ...body,
    id: crypto.randomUUID(),
    api_key: await encrypt(body.api_key, enc),
    api_secret: body.api_secret ? await encrypt(body.api_secret, enc) : undefined,
    created_at: Math.floor(Date.now() / 1000),
  };
  await upsertDDNS(c.env.DB, d);
  return c.json({ id: d.id }, 201);
});

ddns.put("/:id", async (c) => {
  const cfg = await getConfig(c.env.DB);
  const body = await c.req.json<Partial<DDNSAccount>>();
  if (body.api_key && cfg.encryptionKey) body.api_key = await encrypt(body.api_key, cfg.encryptionKey);
  if (body.api_secret && cfg.encryptionKey) body.api_secret = await encrypt(body.api_secret, cfg.encryptionKey);
  await upsertDDNS(c.env.DB, { ...body, id: c.req.param("id") } as DDNSAccount);
  return c.json({ ok: true });
});

ddns.delete("/:id", async (c) => {
  await deleteDDNS(c.env.DB, c.req.param("id"));
  return c.json({ ok: true });
});

// POST /api/ddns/:id/test  - verify API key works
ddns.post("/:id/test", async (c) => {
  const cfg = await getConfig(c.env.DB);
  const row = await c.env.DB.prepare("SELECT * FROM ddnsgo WHERE id=?").bind(c.req.param("id")).first<DDNSAccount>();
  if (!row) return c.json({ error: "Not found" }, 404);
  const apiKey = await decrypt(row.api_key, cfg.encryptionKey!);
  try {
    if (row.platform === "cloudflare") {
      const r = await fetch("https://api.cloudflare.com/client/v4/user/tokens/verify", {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      const data = await r.json<{ success: boolean }>();
      return c.json({ ok: data.success });
    }
    return c.json({ ok: false, error: "Test not implemented for this platform" });
  } catch (e) {
    return c.json({ ok: false, error: String(e) });
  }
});

export default ddns;
