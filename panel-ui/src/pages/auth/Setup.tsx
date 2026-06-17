import { Form, Input, Button, Card, Typography, App } from "antd";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { api } from "../../api/client";
import { useAuthStore } from "../../stores/auth";

export default function Setup() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const { setInitialized } = useAuthStore();
  const { message } = App.useApp();

  const onFinish = async (v: { username: string; password: string; siteName?: string }) => {
    try {
      await api.init(v);
      setInitialized(true);
      message.success(t("success"));
      nav("/login");
    } catch (e: unknown) {
      message.error(e instanceof Error ? e.message : t("error"));
    }
  };

  return (
    <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "100vh" }}>
      <Card style={{ width: 400 }}>
        <Typography.Title level={3}>{t("setup_title")}</Typography.Title>
        <Typography.Text type="secondary">{t("setup_desc")}</Typography.Text>
        <Form layout="vertical" onFinish={onFinish} style={{ marginTop: 24 }}>
          <Form.Item name="siteName" label={t("site_name")}>
            <Input placeholder="VPStatus" />
          </Form.Item>
          <Form.Item name="username" label={t("username")} rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="password" label={t("password")} rules={[{ required: true, min: 8 }]}>
            <Input.Password />
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit" block>{t("submit")}</Button>
          </Form.Item>
        </Form>
      </Card>
    </div>
  );
}
