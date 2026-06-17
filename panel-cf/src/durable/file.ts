import { DurableObject } from "cloudflare:workers";

// FileDO: stateful file transfer session (browser <-> agent)
export class FileDO extends DurableObject {
  private pending = new Map<string, { resolve: (v: unknown) => void }>();

  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const action = url.searchParams.get("action");

    if (action === "result") {
      const body = await req.json<{ id: string; data: unknown }>();
      const p = this.pending.get(body.id);
      if (p) { p.resolve(body.data); this.pending.delete(body.id); }
      return new Response("ok");
    }

    if (action === "wait") {
      const id = url.searchParams.get("id")!;
      return new Response(
        await new Promise(resolve => {
          this.pending.set(id, { resolve });
          setTimeout(() => { this.pending.delete(id); resolve(JSON.stringify({ error: "Timeout" })); }, 15000);
        }) as string,
        { headers: { "Content-Type": "application/json" } }
      );
    }

    return new Response("Not found", { status: 404 });
  }
}
