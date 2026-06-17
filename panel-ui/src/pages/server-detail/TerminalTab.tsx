import { useEffect, useRef } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";

export default function TerminalTab({ serverId }: { serverId: string }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const term = new Terminal({ cursorBlink: true, fontFamily: "monospace" });
    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.open(containerRef.current);
    fitAddon.fit();

    const proto = location.protocol === "https:" ? "wss" : "ws";
    const ws = new WebSocket(`${proto}://${location.host}/api/services/${serverId}/terminal`);
    ws.onopen = () => term.write("\r\n\x1b[32mConnected\x1b[0m\r\n");
    ws.onmessage = e => term.write(e.data);
    ws.onclose = () => term.write("\r\n\x1b[31mDisconnected\x1b[0m\r\n");
    term.onData(d => { if (ws.readyState === WebSocket.OPEN) ws.send(d); });

    const ro = new ResizeObserver(() => fitAddon.fit());
    ro.observe(containerRef.current);

    return () => { term.dispose(); ws.close(); ro.disconnect(); };
  }, [serverId]);

  return <div ref={containerRef} style={{ height: 500, background: "#000" }} />;
}
