import { useEffect, useState } from "react";
import { Table, Button, Modal, Form, Input, Select, InputNumber, Space, Popconfirm, App, Tag, Typography } from "antd";
import { PlusOutlined, EditOutlined, DeleteOutlined, InfoCircleOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { api, Server } from "../../api/client";
import StatusBadge from "../../components/StatusBadge";

const MODE_OPTIONS = [
  { value: "passive", label: "Passive (Agent)" },
  { value: "active_ssh", label: "Active SSH" },
  { value: "active_tcp", label: "Active TCP" },
  { value: "active_udp", label: "Active UDP" },
  { value: "active_icmp", label: "Active ICMP" },
  { value: "active_http", label: "Active HTTP/HTTPS" },
];

export default function Servers() {
  const { t } = useTranslation();
  const { message, modal } = App.useApp();
  const nav = useNavigate();
  const [servers, setServers] = useState<Server[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Server | null>(null);
  const [form] = Form.useForm();
  const [regKey, setRegKey] = useState("");

  const load = () => { setLoading(true); api.servers().then(setServers).finally(() => setLoading(false)); };
  useEffect(() => { load(); api.get<{ key: string }>("/api/servers/registration-key").then(d => setRegKey(d.key)).catch(() => {}); }, []);

  const openAdd = () => { setEditing(null); form.resetFields(); setOpen(true); };
  const openEdit = (s: Server) => { setEditing(s); form.setFieldsValue(s); setOpen(true); };

  const onSave = async (v: Partial<Server>) => {
    try {
      if (editing) { await api.updateServer(editing.id, v); }
      else { await api.createServer(v); }
      message.success(t("success"));
      setOpen(false);
      load();
    } catch (e: unknown) { message.error(e instanceof Error ? e.message : t("error")); }
  };

  const onDelete = async (id: string) => {
    await api.deleteServer(id);
    message.success(t("success"));
    load();
  };

  const showInstallCmd = (s: Server) => {
    const cmd = `curl -sSL https://your-panel.example.com/install.sh | sh -s -- -panel https://your-panel.example.com -key ${regKey}`;
    modal.info({
      title: t("install_cmd"),
      content: <Typography.Text code copyable>{cmd}</Typography.Text>,
      width: 600,
    });
  };

  return (
    <>
      <Space style={{ marginBottom: 12 }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={openAdd}>{t("add")}</Button>
        <Button onClick={() => modal.info({
          title: t("registration_key"),
          content: <Typography.Text code copyable>{regKey}</Typography.Text>,
        })}>{t("registration_key")}</Button>
      </Space>

      <Table rowKey="id" dataSource={servers} loading={loading}
        columns={[
          { title: t("name"), dataIndex: "name", render: (n, r) => <a onClick={() => nav(`/servers/${r.id}`)}><StatusBadge status={r.status} /> {n}</a> },
          { title: t("remark"), dataIndex: "remark" },
          { title: t("mode"), dataIndex: "mode", render: m => <Tag>{m}</Tag> },
          { title: "IP", dataIndex: "reported_ip" },
          { title: "OS", dataIndex: "os_name" },
          { title: t("actions"), render: (_, r) => (
            <Space>
              <Button size="small" icon={<InfoCircleOutlined />} onClick={() => nav(`/servers/${r.id}`)} />
              <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(r)} />
              {r.mode === "passive" && <Button size="small" onClick={() => showInstallCmd(r)}>CMD</Button>}
              <Popconfirm title={t("confirm_delete")} onConfirm={() => onDelete(r.id)}>
                <Button size="small" danger icon={<DeleteOutlined />} />
              </Popconfirm>
            </Space>
          )},
        ]}
      />

      <Modal title={editing ? t("edit") : t("add")} open={open} onCancel={() => setOpen(false)} onOk={form.submit} width={520}>
        <Form form={form} layout="vertical" onFinish={onSave}>
          <Form.Item name="name" label={t("name")} rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="remark" label={t("remark")}><Input /></Form.Item>
          <Form.Item name="mode" label={t("mode")} rules={[{ required: true }]} initialValue="passive">
            <Select options={MODE_OPTIONS} />
          </Form.Item>
          <Form.Item shouldUpdate={(p, c) => p.mode !== c.mode} noStyle>
            {({ getFieldValue }) => {
              const mode = getFieldValue("mode");
              return (
                <>
                  {mode !== "passive" && <>
                    <Form.Item name="probe_host" label={t("host")} rules={[{ required: true }]}><Input /></Form.Item>
                    {["active_tcp","active_udp"].includes(mode) && <Form.Item name="probe_port" label={t("port")}><InputNumber style={{ width: "100%" }} /></Form.Item>}
                  </>}
                  {mode === "active_ssh" && <>
                    <Form.Item name="ssh_user" label="SSH User"><Input /></Form.Item>
                    <Form.Item name="ssh_port" label="SSH Port" initialValue={22}><InputNumber style={{ width: "100%" }} /></Form.Item>
                    <Form.Item name="ssh_password" label="SSH Password"><Input.Password /></Form.Item>
                  </>}
                </>
              );
            }}
          </Form.Item>
          <Form.Item name="update_interval" label={t("interval") + " (s)"} initialValue={60}>
            <InputNumber min={60} max={86400} style={{ width: "100%" }} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
