import { DurableObject } from "cloudflare:workers";

interface Session {
  ws: WebSocket;
  agentWs: WebSocket | null;
}

// TerminalDO: bridges browser WebSocket <-> Agent WebSocket
export class TerminalDO extends DurableObject {
  private sessions = new Map<string, Session>();

  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const serverId = url.searchParams.get("serverId") ?? "";
    const role = url.searchParams.get("role") ?? "browser"; // "browser" | "agent"

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);

    const sessionId = crypto.randomUUID();
    if (role === "browser") {
      this.sessions.set(sessionId, { ws: server, agentWs: null });
      server.addEventListener("message", e => {
        // Forward to agent if connected
        const session = [...this.sessions.values()].find(s => s.ws === server);
        session?.agentWs?.send(e.data as string);
      });
      server.addEventListener("close", () => this.sessions.delete(sessionId));
    } else {
      // Agent connects: find the browser session for this serverId
      const browserSession = [...this.sessions.entries()].find(
        ([, s]) => !s.agentWs
      );
      if (browserSession) {
        browserSession[1].agentWs = server;
        server.addEventListener("message", e => browserSession[1].ws.send(e.data as string));
        server.addEventListener("close", () => { browserSession[1].agentWs = null; });
      }
    }

    return new Response(null, { status: 101, webSocket: client });
  }
}
