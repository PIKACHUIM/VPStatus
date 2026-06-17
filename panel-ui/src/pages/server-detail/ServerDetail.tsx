import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Tabs, Card, Descriptions, Button, Spin, Space, Typography } from "antd";
import { ArrowLeftOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { api, Server, Metrics } from "../../api/client";
import StatusBadge from "../../components/StatusBadge";
import TerminalTab from "./TerminalTab";
import FilesTab from "./FilesTab";
import FirewallTab from "./FirewallTab";
import TasksTab from "./TasksTab";
import ServicesTab from "./ServicesTab";

function parseMetrics(s?: string): Metrics | null {
  try { return s ? JSON.parse(s) : null; } catch { return null; }
}
function fmtTime(ts: number) { return new Date(ts * 1000).toLocaleTimeString(); }
function fmtSize(b: number) {
  if (b > 1e9) return (b / 1e9).toFixed(1) + " GB";
  if (b > 1e6) return (b / 1e6).toFixed(1) + " MB";
  return (b / 1024).toFixed(0) + " KB";
}

export default function ServerDetail() {
  const { id } = useParams<{ id: string }>();
  const { t } = useTranslation();
  const nav = useNavigate();
  const [server, setServer] = useState<Server | null>(null);

  useEffect(() => {
    if (!id) return;
    api.publicServer(id).then(setServer);
    const timer = setInterval(() => api.publicServer(id).then(setServer), 10000);
    return () => clearInterval(timer);
  }, [id]);

  if (!server) return <Spin />;
  const m = parseMetrics(server.metrics_current);
  const hist: Metrics[] = (() => { try { return server.metrics_history ? JSON.parse(server.metrics_history) : []; } catch { return []; } })();

  const chartData = hist.slice(-60).map(h => ({
    time: fmtTime(h.ts), cpu: +h.cpu_usage.toFixed(1),
    ram: +(h.ram_used / h.ram_total * 100).toFixed(1),
    net_in: h.net_in, net_out: h.net_out,
  }));

  const isSSHorAgent = ["active_ssh", "passive"].includes(server.mode);

  const tabs = [
    {
      key: "overview", label: "Overview",
      children: (
        <>
          <Descriptions bordered size="small" column={{ xs: 1, sm: 2 }}>
            <Descriptions.Item label={t("status")}><StatusBadge status={server.status} /></Descriptions.Item>
            <Descriptions.Item label="IP">{server.reported_ip}</Descriptions.Item>
            <Descriptions.Item label={t("name")}>{server.hostname}</Descriptions.Item>
            <Descriptions.Item label="OS">{server.os_name}</Descriptions.Item>
            <Descriptions.Item label="Kernel">{server.kernel}</Descriptions.Item>
            {m && <>
              <Descriptions.Item label={t("uptime")}>{Math.floor(m.uptime / 86400)}d {Math.floor((m.uptime % 86400) / 3600)}h</Descriptions.Item>
              <Descriptions.Item label={t("cpu")}>{m.cpu_usage.toFixed(1)}% ({m.cpu_cores} cores)</Descriptions.Item>
              <Descriptions.Item label={t("ram")}>{fmtSize(m.ram_used)} / {fmtSize(m.ram_total)}</Descriptions.Item>
              <Descriptions.Item label={t("disk")}>{fmtSize(m.disk_used)} / {fmtSize(m.disk_total)}</Descriptions.Item>
              <Descriptions.Item label={t("net_in")}>{fmtSize(m.net_in)}/s (total: {fmtSize(m.net_in_total)})</Descriptions.Item>
              <Descriptions.Item label={t("net_out")}>{fmtSize(m.net_out)}/s (total: {fmtSize(m.net_out_total)})</Descriptions.Item>
            </>}
          </Descriptions>
          {chartData.length > 1 && (
            <Card style={{ marginTop: 16 }} title="History">
              <Typography.Text>CPU %</Typography.Text>
              <ResponsiveContainer width="100%" height={120}>
                <LineChart data={chartData}>
                  <XAxis dataKey="time" hide />
                  <YAxis domain={[0, 100]} hide />
                  <Tooltip />
                  <Line type="monotone" dataKey="cpu" stroke="#1677ff" dot={false} />
                </LineChart>
              </ResponsiveContainer>
              <Typography.Text>RAM %</Typography.Text>
              <ResponsiveContainer width="100%" height={120}>
                <LineChart data={chartData}>
                  <XAxis dataKey="time" hide />
                  <YAxis domain={[0, 100]} hide />
                  <Tooltip />
                  <Line type="monotone" dataKey="ram" stroke="#52c41a" dot={false} />
                </LineChart>
              </ResponsiveContainer>
              <Typography.Text>Network (bytes/s)</Typography.Text>
              <ResponsiveContainer width="100%" height={120}>
                <LineChart data={chartData}>
                  <XAxis dataKey="time" hide />
                  <YAxis hide />
                  <Tooltip formatter={(v) => [fmtSize(Number(v)) + "/s", ""]} />
                  <Line type="monotone" dataKey="net_in" stroke="#722ed1" dot={false} name="↓ In" />
                  <Line type="monotone" dataKey="net_out" stroke="#fa8c16" dot={false} name="↑ Out" />
                </LineChart>
              </ResponsiveContainer>
            </Card>
          )}
        </>
      ),
    },
    ...(isSSHorAgent ? [
      { key: "terminal", label: t("terminal"), children: <TerminalTab serverId={id!} /> },
      { key: "files", label: t("files"), children: <FilesTab serverId={id!} /> },
      { key: "firewall", label: t("firewall"), children: <FirewallTab serverId={id!} /> },
      { key: "tasks", label: t("tasks"), children: <TasksTab serverId={id!} /> },
      { key: "services", label: t("services"), children: <ServicesTab serverId={id!} /> },
    ] : []),
  ];

  return (
    <>
      <Space style={{ marginBottom: 12 }}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => nav(-1)}>Back</Button>
        <Typography.Title level={4} style={{ margin: 0 }}>{server.name}</Typography.Title>
        <StatusBadge status={server.status} />
      </Space>
      <Tabs items={tabs} />
    </>
  );
}

