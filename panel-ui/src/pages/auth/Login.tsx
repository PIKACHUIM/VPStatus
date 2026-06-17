import { useState } from "react";
import { Form, Input, Button, Card, Typography, App } from "antd";
import { useTranslation } from "react-i18next";
import { api } from "../../api/client";
import { useAuthStore } from "../../stores/auth";

export default function Login() {
  const { t } = useTranslation();
  const { setToken } = useAuthStore();
  const { message } = App.useApp();
  const [totpStep, setTotpStep] = useState(false);
  const [preToken, setPreToken] = useState("");

  const onLogin = async (v: { username: string; password: string }) => {
    try {
      const res = await api.login(v);
      if (res.requireTotp) {
        setPreToken(res.preToken!);
        setTotpStep(true);
      } else {
        setToken(res.accessToken!, "admin");
        window.location.href = "/";
      }
    } catch (e: unknown) {
      message.error(e instanceof Error ? e.message : t("error"));
    }
  };

  const onTotp = async (v: { code: string }) => {
    try {
      const res = await api.totpVerify({ preToken, code: v.code });
      setToken(res.accessToken, "admin");
      window.location.href = "/";
    } catch (e: unknown) {
      message.error(e instanceof Error ? e.message : t("error"));
    }
  };

  return (
    <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "100vh" }}>
      <Card style={{ width: 360 }}>
        <Typography.Title level={3}>VPStatus</Typography.Title>
        {!totpStep ? (
          <Form layout="vertical" onFinish={onLogin}>
            <Form.Item name="username" label={t("username")} rules={[{ required: true }]}>
              <Input autoFocus />
            </Form.Item>
            <Form.Item name="password" label={t("password")} rules={[{ required: true }]}>
              <Input.Password />
            </Form.Item>
            <Button type="primary" htmlType="submit" block>{t("login")}</Button>
          </Form>
        ) : (
          <Form layout="vertical" onFinish={onTotp}>
            <Form.Item name="code" label={t("totp_code")} rules={[{ required: true, len: 6 }]}>
              <Input autoFocus maxLength={6} />
            </Form.Item>
            <Button type="primary" htmlType="submit" block>{t("submit")}</Button>
          </Form>
        )}
      </Card>
    </div>
  );
}
