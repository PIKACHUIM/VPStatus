import { useEffect, useState } from "react";
import { Tabs, Form, Input, Switch, Button, Table, Space, Popconfirm, Modal, InputNumber, App, Card, Typography, QRCode, Steps } from "antd";
import { PlusOutlined, DeleteOutlined, ReloadOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { api } from "../../api/client";

interface User { id: string; username: string; email?: string; role: string; totp_enabled: number; last_login_at?: number; }

export default function SettingsPage() {
  const { t } = useTranslation();
  const { message } = App.useApp();

  // General
  const [cfg, setCfg] = useState<{ siteName?: string; publicDashboard?: boolean }>({});
  const [cfgForm] = Form.useForm();
  useEffect(() => {
    api.config().then((d: unknown) => { const c = d as typeof cfg; setCfg(c); cfgForm.setFieldsValue(c); });
  }, []);
  const saveCfg = async (v: typeof cfg) => {
    await api.updateConfig(v);
    message.success(t("success"));
  };

  // Users
  const [users, setUsers] = useState<User[]>([]);
  const [userOpen, setUserOpen] = useState(false);
  const [userForm] = Form.useForm();
  const loadUsers = () => api.users().then(d => setUsers(d as User[]));
  useEffect(() => { loadUsers(); }, []);

  // TOTP
  const [totpStep, setTotpStep] = useState(0);
  const [totpSecret, setTotpSecret] = useState("");
  const [totpUri, setTotpUri] = useState("");
  const [totpForm] = Form.useForm();
  const startTotp = async () => {
    const r = await api.post<{ secret: string; uri: string }>("/api/auth/totp/enable");
    setTotpSecret(r.secret); setTotpUri(r.uri); setTotpStep(1);
  };
  const verifyTotp = async (v: { code: string }) => {
    await api.post("/api/auth/totp/enable", { secret: totpSecret, code: v.code });
    message.success("TOTP enabled"); setTotpStep(0);
  };

  const tabs = [
    {
      key: "general", label: "General",
      children: (
        <Card>
          <Form form={cfgForm} layout="vertical" onFinish={saveCfg} style={{ maxWidth: 400 }}>
            <Form.Item name="siteName" label={t("site_name")}><Input /></Form.Item>
            <Form.Item name="publicDashboard" label={t("public_dashboard")} valuePropName="checked">
              <Switch />
            </Form.Item>
            <Button type="primary" htmlType="submit">{t("save")}</Button>
          </Form>
        </Card>
      ),
    },
    {
      key: "users", label: "Users",
      children: (
        <>
          <Button icon={<PlusOutlined />} onClick={() => { userForm.resetFields(); setUserOpen(true); }} style={{ marginBottom: 8 }}>
            {t("add")}
          </Button>
          <Table rowKey="id" dataSource={users} size="small"
            columns={[
              { title: t("username"), dataIndex: "username" },
              { title: "Role", dataIndex: "role" },
              { title: "TOTP", dataIndex: "totp_enabled", render: v => v ? "✓" : "✗" },
              { title: "Last Login", dataIndex: "last_login_at", render: v => v ? new Date(v * 1000).toLocaleString() : "-" },
              { title: t("actions"), render: (_, r) => (
                <Popconfirm title={t("confirm_delete")} onConfirm={async () => { await api.deleteUser(r.id); loadUsers(); }}>
                  <Button size="small" danger icon={<DeleteOutlined />} />
                </Popconfirm>
              )},
            ]}
          />
          <Modal title="Add User" open={userOpen} onCancel={() => setUserOpen(false)} onOk={userForm.submit}>
            <Form form={userForm} layout="vertical" onFinish={async v => {
              await api.createUser(v); message.success(t("success")); setUserOpen(false); loadUsers();
            }}>
              <Form.Item name="username" label={t("username")} rules={[{ required: true }]}><Input /></Form.Item>
              <Form.Item name="password" label={t("password")} rules={[{ required: true, min: 8 }]}><Input.Password /></Form.Item>
              <Form.Item name="email" label="Email"><Input /></Form.Item>
              <Form.Item name="role" label="Role" initialValue="viewer">
                <Input />
              </Form.Item>
            </Form>
          </Modal>
        </>
      ),
    },
    {
      key: "totp", label: "TOTP",
      children: (
        <Card style={{ maxWidth: 480 }}>
          <Steps current={totpStep} style={{ marginBottom: 24 }}
            items={[{ title: "Generate" }, { title: "Scan & Verify" }, { title: "Done" }]}
          />
          {totpStep === 0 && (
            <Space direction="vertical">
              <Typography.Text>Enable two-factor authentication with an authenticator app.</Typography.Text>
              <Button type="primary" onClick={startTotp}>{t("enable_totp")}</Button>
              <Button danger onClick={async () => { await api.del("/api/auth/totp"); message.success("TOTP disabled"); }}>
                {t("disable_totp")}
              </Button>
            </Space>
          )}
          {totpStep === 1 && (
            <Space direction="vertical" align="center">
              <QRCode value={totpUri} size={200} />
              <Typography.Text copyable code>{totpSecret}</Typography.Text>
              <Form form={totpForm} layout="inline" onFinish={verifyTotp}>
                <Form.Item name="code" rules={[{ required: true, len: 6 }]}>
                  <Input placeholder={t("totp_code")} maxLength={6} />
                </Form.Item>
                <Button type="primary" htmlType="submit">Verify</Button>
              </Form>
            </Space>
          )}
        </Card>
      ),
    },
  ];

  return <Tabs items={tabs} />;
}
