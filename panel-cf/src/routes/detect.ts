import { Hono } from "hono";
import type { Env, Detect } from "../types.js";
import { listDetects, upsertDetect, deleteDetect } from "../db/queries.js";

const detect = new Hono<{ Bindings: Env }>();

detect.get("/", async (c) => c.json(await listDetects(c.env.DB)));

detect.post("/", async (c) => {
  const body = await c.req.json<Omit<Detect, "id" | "created_at">>();
  if (!body.name || !body.type || !body.target) return c.json({ error: "Missing fields" }, 400);
  const d: Detect = { ...body, id: crypto.randomUUID(), created_at: Math.floor(Date.now() / 1000) };
  await upsertDetect(c.env.DB, d);
  return c.json({ id: d.id }, 201);
});

detect.put("/:id", async (c) => {
  const body = await c.req.json<Partial<Detect>>();
  await upsertDetect(c.env.DB, { ...body, id: c.req.param("id") } as Detect);
  return c.json({ ok: true });
});

detect.delete("/:id", async (c) => {
  await deleteDetect(c.env.DB, c.req.param("id"));
  return c.json({ ok: true });
});

export default detect;
