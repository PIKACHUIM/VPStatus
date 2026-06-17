import { Outlet, useNavigate, useLocation } from "react-router-dom";
import { Layout as AntLayout, Menu, Switch, Button, Space, Select } from "antd";
import {
  DashboardOutlined, CloudServerOutlined, RadarChartOutlined,
  GlobalOutlined, SettingOutlined, LogoutOutlined, BulbOutlined
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { useAuthStore } from "../stores/auth";
import { LANGS } from "../locales";
import i18n from "../locales";

const { Sider, Content, Header } = AntLayout;

export default function Layout({ dark, setDark }: { dark: boolean; setDark: (v: boolean) => void }) {
  const { t } = useTranslation();
  const nav = useNavigate();
  const loc = useLocation();
  const { logout } = useAuthStore();

  const items = [
    { key: "/", icon: <DashboardOutlined />, label: t("dashboard") },
    { key: "/servers", icon: <CloudServerOutlined />, label: t("servers") },
    { key: "/detect", icon: <RadarChartOutlined />, label: t("detect") },
    { key: "/ddns", icon: <GlobalOutlined />, label: t("ddns") },
    { key: "/settings", icon: <SettingOutlined />, label: t("settings") },
  ];

  return (
    <AntLayout style={{ minHeight: "100vh" }}>
      <Sider collapsible theme={dark ? "dark" : "light"}>
        <div style={{ padding: "16px", fontWeight: "bold", fontSize: 16, textAlign: "center" }}>VPStatus</div>
        <Menu
          theme={dark ? "dark" : "light"}
          selectedKeys={[loc.pathname.startsWith("/servers/") ? "/servers" : loc.pathname]}
          items={items}
          onClick={({ key }) => nav(key)}
        />
      </Sider>
      <AntLayout>
        <Header style={{ background: dark ? "#141414" : "#fff", padding: "0 16px", display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 12 }}>
          <Space>
            <Select
              value={i18n.language}
              size="small"
              options={LANGS.map(l => ({ value: l.code, label: l.label }))}
              onChange={v => { i18n.changeLanguage(v); localStorage.setItem("lang", v); }}
              style={{ width: 130 }}
            />
            <Switch checked={dark} onChange={setDark} checkedChildren="🌙" unCheckedChildren="☀️" />
            <Button icon={<LogoutOutlined />} type="text" onClick={() => { logout(); window.location.href = "/login"; }}>
              {t("logout")}
            </Button>
          </Space>
        </Header>
        <Content style={{ margin: 16 }}>
          <Outlet />
        </Content>
      </AntLayout>
    </AntLayout>
  );
}

