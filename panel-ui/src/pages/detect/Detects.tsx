import { useEffect, useState } from "react";
import { Table, Button, Modal, Form, Input, Select, InputNumber, Space, Popconfirm, App } from "antd";
import { PlusOutlined, EditOutlined, DeleteOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { api, Detect } from "../../api/client";

const PRESET_TARGETS = [
  { value: "8.8.8.8", label: "Google DNS (8.8.8.8)" },
  { value: "1.1.1.1", label: "Cloudflare DNS (1.1.1.1)" },
  { value: "114.114.114.114", label: "114 DNS" },
  { value: "119.29.29.29", label: "DNSPod (119.29.29.29)" },
  { value: "www.baidu.com", label: "Baidu" },
  { value: "www.google.com", label: "Google" },
  { value: "www.bing.com", label: "Bing" },
];

export default function Detects() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const [items, setItems] = useState<Detect[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Detect | null>(null);
  const [form] = Form.useForm();

  const load = () => api.detects().then(setItems);
  useEffect(() => { load(); }, []);

  const onSave = async (v: Partial<Detect>) => {
    try {
      if (editing) { await api.updateDetect(editing.id, v); }
      else { await api.createDetect(v); }
      message.success(t("success"));
      setOpen(false);
      load();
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
          { title: t("type"), dataIndex: "type" },
          { title: t("target"), dataIndex: "target" },
          { title: t("interval") + " (s)", dataIndex: "interval" },
          { title: t("actions"), render: (_, r) => (
            <Space>
              <Button size="small" icon={<EditOutlined />} onClick={() => { setEditing(r); form.setFieldsValue(r); setOpen(true); }} />
              <Popconfirm title={t("confirm_delete")} onConfirm={async () => { await api.deleteDetect(r.id); load(); }}>
                <Button size="small" danger icon={<DeleteOutlined />} />
              </Popconfirm>
            </Space>
          )},
        ]}
      />
      <Modal title={editing ? t("edit") : t("add")} open={open} onCancel={() => setOpen(false)} onOk={form.submit}>
        <Form form={form} layout="vertical" onFinish={onSave}>
          <Form.Item name="name" label={t("name")} rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="type" label={t("type")} rules={[{ required: true }]} initialValue="ping">
            <Select options={[{ value: "ping" }, { value: "tcping" }, { value: "http" }]} />
          </Form.Item>
          <Form.Item name="target" label={t("target")} rules={[{ required: true }]}>
            <Select showSearch allowClear mode="tags" options={PRESET_TARGETS} />
          </Form.Item>
          <Form.Item shouldUpdate={(p, c) => p.type !== c.type} noStyle>
            {({ getFieldValue }) => getFieldValue("type") === "tcping" && (
              <Form.Item name="target_port" label={t("port")}><InputNumber style={{ width: "100%" }} /></Form.Item>
            )}
          </Form.Item>
          <Form.Item name="interval" label={t("interval") + " (s)"} initialValue={60}>
            <InputNumber min={10} style={{ width: "100%" }} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}

