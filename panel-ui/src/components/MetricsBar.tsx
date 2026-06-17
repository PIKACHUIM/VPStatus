import { Progress, Space, Typography } from "antd";
import type { Metrics } from "../api/client";

function fmt(bytes: number, unit = "B/s") {
  if (bytes > 1e9) return (bytes / 1e9).toFixed(1) + " G" + unit;
  if (bytes > 1e6) return (bytes / 1e6).toFixed(1) + " M" + unit;
  if (bytes > 1e3) return (bytes / 1e3).toFixed(1) + " K" + unit;
  return bytes + " " + unit;
}
function fmtGB(bytes: number) { return (bytes / 1073741824).toFixed(1) + " GB"; }
function fmtUptime(s: number) {
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600);
  return d > 0 ? `${d}d ${h}h` : `${h}h`;
}

export default function MetricsBar({ m }: { m: Metrics }) {
  const cpuColor = m.cpu_usage > 90 ? "#ff4d4f" : m.cpu_usage > 70 ? "#faad14" : "#52c41a";
  const ramPct = m.ram_total ? Math.round(m.ram_used / m.ram_total * 100) : 0;
  const diskPct = m.disk_total ? Math.round(m.disk_used / m.disk_total * 100) : 0;

  return (
    <Space size={4} wrap>
      <Typography.Text type="secondary">{fmtUptime(m.uptime)}</Typography.Text>
      <span>CPU <Progress percent={Math.round(m.cpu_usage)} size="small" strokeColor={cpuColor} style={{ width: 80 }} /></span>
      <span>RAM <Progress percent={ramPct} size="small" style={{ width: 80 }} format={() => fmtGB(m.ram_used)} /></span>
      <span>HDD <Progress percent={diskPct} size="small" style={{ width: 80 }} format={() => fmtGB(m.disk_used)} /></span>
      <Typography.Text>↑{fmt(m.net_out)} ↓{fmt(m.net_in)}</Typography.Text>
    </Space>
  );
}
