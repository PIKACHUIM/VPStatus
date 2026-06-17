import { useEffect, useState } from "react";
import { Row, Col, Card, Segmented, Spin, Table, Tag, Typography } from "antd";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { api, Server, Metrics } from "../../api/client";
import StatusBadge from "../../components/StatusBadge";
import MetricsBar from "../../components/MetricsBar";

function parseMetrics(s?: string): Metrics | null {
  try { return s ? JSON.parse(s) : null; } catch { return null; }
}
function parseLocation(s?: string): { lat: number; lon: number } | null {
  try { return s ? JSON.parse(s) : null; } catch { return null; }
}

export default function Dashboard() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const [servers, setServers] = useState<Server[]>([]);
  const [view, setView] = useState<"card" | "list">("card");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.publicServers().then(s => { setServers(s); setLoading(false); }).catch(() => setLoading(false));
    const id = setInterval(() => api.publicServers().then(setServers).catch(() => {}), 30000);
    return () => clearInterval(id);
  }, []);

  const mapServers = servers.filter(s => parseLocation(s.location));

  return (
    <Spin spinning={loading}>
      {/* Global map */}
      <Card style={{ marginBottom: 16 }} styles={{ body: { padding: 0 } }}>
        <MapContainer center={[20, 0]} zoom={2} style={{ height: 280, width: "100%" }}>
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          {mapServers.map(s => {
            const loc = parseLocation(s.location)!;
            return (
              <Marker key={s.id} position={[loc.lat, loc.lon]}>
                <Popup>
                  <b>{s.name}</b><br />
                  {s.hostname}<br />
                  <StatusBadge status={s.status} />
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>
      </Card>

      {/* View toggle */}
      <div style={{ marginBottom: 12 }}>
        <Segmented
          options={[{ label: t("card_view"), value: "card" }, { label: t("list_view"), value: "list" }]}
          value={view}
          onChange={v => setView(v as "card" | "list")}
        />
      </div>

      {view === "card" ? (
        <Row gutter={[12, 12]}>
          {servers.map(s => {
            const m = parseMetrics(s.metrics_current);
            return (
              <Col key={s.id} xs={24} sm={12} lg={8} xxl={6}>
                <Card
                  hoverable size="small"
                  title={<><StatusBadge status={s.status} /> {s.name}</>}
                  extra={<Typography.Text type="secondary">{s.hostname}</Typography.Text>}
                  onClick={() => nav(`/servers/${s.id}`)}
                >
                  {s.remark && <Typography.Text type="secondary">{s.remark}</Typography.Text>}
                  {m && <div style={{ marginTop: 8 }}><MetricsBar m={m} /></div>}
                </Card>
              </Col>
            );
          })}
        </Row>
      ) : (
        <Table
          rowKey="id"
          dataSource={servers}
          onRow={r => ({ onClick: () => nav(`/servers/${r.id}`) })}
          columns={[
            { title: t("name"), dataIndex: "name", render: (n, r) => <><StatusBadge status={r.status} /> {n}</> },
            { title: t("remark"), dataIndex: "remark" },
            { title: "IP", dataIndex: "reported_ip" },
            { title: t("cpu"), render: (_, r) => { const m = parseMetrics(r.metrics_current); return m ? `${m.cpu_usage.toFixed(1)}%` : "-"; } },
            { title: t("ram"), render: (_, r) => { const m = parseMetrics(r.metrics_current); return m ? `${(m.ram_used/m.ram_total*100).toFixed(0)}%` : "-"; } },
          ]}
        />
      )}
    </Spin>
  );
}
