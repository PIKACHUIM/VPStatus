import { useEffect, useState } from "react";
import { Table, Button, Form, Input, Select, Space, App, Card } from "antd";
import { DeleteOutlined, ReloadOutlined } from "@ant-design/icons";
import { api } from "../../api/client";

export default function FirewallTab({ serverId }: { serverId: string }) {
  const { message } = App.useApp();
  const [data, setData] = useState<{ backend: string; raw: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm();

  const load = () => {
    setLoading(true);
    api.firewall(serverId).then(d => setData(d as { backend: string; raw: string })).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, [serverId]);

  const onAdd = async (v: { protocol: string; port: number; action: string }) => {
    await api.firewallAdd(serverId, v);
    message.success("Rule added");
    form.resetFields();
    load();
  };

  return (
    <>
      <Card size="small" title="Add Rule" style={{ marginBottom: 12 }}>
        <Form form={form} layout="inline" onFinish={onAdd}>
          <Form.Item name="protocol" initialValue="tcp" rules={[{ required: true }]}>
            <Select options={[{ value: "tcp" }, { value: "udp" }, { value: "icmp" }]} style={{ width: 80 }} />
          </Form.Item>
          <Form.Item name="port" rules={[{ required: true }]}>
            <Input type="number" placeholder="Port" style={{ width: 100 }} />
          </Form.Item>
          <Form.Item name="action" initialValue="allow" rules={[{ required: true }]}>
            <Select options={[{ value: "allow" }, { value: "deny" }]} style={{ width: 90 }} />
          </Form.Item>
          <Button type="primary" htmlType="submit">Add</Button>
        </Form>
      </Card>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
        <span>Backend: {data?.backend}</span>
        <Button size="small" icon={<ReloadOutlined />} loading={loading} onClick={load}>Refresh</Button>
      </div>
      <pre style={{ background: "#f5f5f5", padding: 12, borderRadius: 4, overflow: "auto", maxHeight: 400 }}>
        {data?.raw ?? "Loading..."}
      </pre>
    </>
  );
}
