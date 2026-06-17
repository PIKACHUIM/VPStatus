import { useEffect, useState } from "react";
import { Table, Button, Space, App } from "antd";
import { ReloadOutlined } from "@ant-design/icons";
import { api } from "../../api/client";

interface SvcInfo { name: string; status: string; }

export default function ServicesTab({ serverId }: { serverId: string }) {
  const { message } = App.useApp();
  const [services, setServices] = useState<SvcInfo[]>([]);
  const [loading, setLoading] = useState(false);

  const load = () => {
    setLoading(true);
    api.services(serverId).then(d => setServices(Array.isArray(d) ? d as SvcInfo[] : [])).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, [serverId]);

  const action = async (name: string, act: string) => {
    await api.serviceAction(serverId, name, act);
    message.success(`${act} sent`);
    setTimeout(load, 1000);
  };

  return (
    <>
      <Button icon={<ReloadOutlined />} onClick={load} loading={loading} style={{ marginBottom: 8 }}>Refresh</Button>
      <Table rowKey="name" dataSource={services} size="small"
        columns={[
          { title: "Name", dataIndex: "name" },
          { title: "Status", dataIndex: "status" },
          { title: "Actions", render: (_, r) => (
            <Space>
              <Button size="small" onClick={() => action(r.name, "start")}>Start</Button>
              <Button size="small" onClick={() => action(r.name, "stop")} danger>Stop</Button>
              <Button size="small" onClick={() => action(r.name, "restart")}>Restart</Button>
            </Space>
          )},
        ]}
      />
    </>
  );
}
