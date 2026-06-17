import { useEffect, useState } from "react";
import { Table, Button, Modal, Form, Input, Select, InputNumber, Space, Popconfirm, App, Tag } from "antd";
import { PlusOutlined, EditOutlined, DeleteOutlined, CheckOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { api, DDNSAccount } from "../../api/client";

const PLATFORMS = [
  { value: "cloudflare", label: "Cloudflare" },
  { value: "dynv6", label: "dynv6" },
  { value: "dnspod", label: "腾讯云 DNSPod" },
  { value: "aliyun", label: "阿里云 DNS" },
];

export default function DDNSPage() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const [items, setItems] = useState<DDNSAccount[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<DDNSAccount | null>(null);
  const [form] = Form.useForm();

  const load = () => api.ddnsList().then(setItems);
  useEffect(() => { load(); }, []);

  const onSave = async (v: Partial<DDNSAccount>) => {
    try {
      if (editing) { await api.updateDDNS(editing.id, v); }
      else { await api.createDDNS(v); }
      message.success(t("success"));
      setOpen(false);
      load();
    } catch (e: unknown) { message.error(e instanceof Error ? e.message : t("error")); }
  };

  const onTest = async (id: string) => {
    try {
      const r = await api.post<{ ok: boolean; error?: string }>(`/api/ddns/${id}/test`);
      r.ok ? message.success("API key valid") : message.error(r.error ?? "Invalid");
    } catch (e: unknown) { message.error(e instanceof Error ? e.message : t("error")); }
  };

  return (
    <>
      <Button type="primary" icon={<PlusOutlined />} onClick={() => { setEditing(null); form.resetFields(); setOpen(true); }} style={{ marginBottom: 12 }}>
        {t("add")}
      </Button>
      <Table rowKey="id" dataSource={items}
        columns={[
          { title: t("name"), dataIndex: "name" },
          { title: t("platform"), dataIndex: "platform", render: p => <Tag>{p}</Tag> },
          { title: t("domain"), dataIndex: "main_domain" },
          { title: "Min Interval", dataIndex: "min_interval", render: v => `${v}s` },
          { title: t("actions"), render: (_, r) => (
            <Space>
              <Button size="small" icon={<CheckOutlined />} onClick={() => onTest(r.id)}>Test</Button>
              <Button size="small" icon={<EditOutlined />} onClick={() => { setEditing(r); form.setFieldsValue(r); setOpen(true); }} />
              <Popconfirm title={t("confirm_delete")} onConfirm={async () => { await api.deleteDDNS(r.id); load(); }}>
                <Button size="small" danger icon={<DeleteOutlined />} />
              </Popconfirm>
            </Space>
          )},
        ]}
      />
      <Modal title={editing ? t("edit") : t("add")} open={open} onCancel={() => setOpen(false)} onOk={form.submit} width={480}>
        <Form form={form} layout="vertical" onFinish={onSave}>
          <Form.Item name="name" label={t("name")} rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="platform" label={t("platform")} rules={[{ required: true }]}>
            <Select options={PLATFORMS} />
          </Form.Item>
          <Form.Item name="main_domain" label={t("domain")} rules={[{ required: true }]}><Input placeholder="example.com" /></Form.Item>
          <Form.Item name="api_key" label="API Key / Token" rules={[{ required: !editing }]}><Input.Password placeholder={editing ? "(unchanged)" : ""} /></Form.Item>
          <Form.Item name="api_secret" label="API Secret (if required)"><Input.Password placeholder={editing ? "(unchanged)" : ""} /></Form.Item>
          <Form.Item name="min_interval" label="Min Interval (s)" initialValue={300}>
            <InputNumber min={60} style={{ width: "100%" }} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
