import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ConfigProvider, theme, App as AntApp } from "antd";
import { useEffect, useState } from "react";
import { useAuthStore } from "./stores/auth";
import { api } from "./api/client";
import Layout from "./components/Layout";
import Setup from "./pages/auth/Setup";
import Login from "./pages/auth/Login";
import Dashboard from "./pages/dashboard/Dashboard";
import Servers from "./pages/servers/Servers";
import ServerDetail from "./pages/server-detail/ServerDetail";
import Detects from "./pages/detect/Detects";
import DDNSPage from "./pages/ddns/DDNSPage";
import SettingsPage from "./pages/settings/SettingsPage";

export default function App() {
  const { token: authToken, initialized, setInitialized } = useAuthStore();
  const [dark, setDark] = useState(() => localStorage.getItem("theme") === "dark");

  useEffect(() => {
    api.get<{ initialized: boolean }>("/api/config")
      .then(d => setInitialized(d.initialized))
      .catch(() => setInitialized(false));
  }, []);

  useEffect(() => { localStorage.setItem("theme", dark ? "dark" : "light"); }, [dark]);

  if (initialized === null) return null; // loading

  return (
    <ConfigProvider theme={{ algorithm: dark ? theme.darkAlgorithm : theme.defaultAlgorithm }}>
      <AntApp>
        <BrowserRouter>
          <Routes>
            <Route path="/setup" element={initialized ? <Navigate to="/" /> : <Setup />} />
            <Route path="/login" element={authToken ? <Navigate to="/" /> : <Login />} />
            <Route element={!initialized ? <Navigate to="/setup" /> : !authToken ? <Navigate to="/login" /> : <Layout dark={dark} setDark={setDark} />}>
              <Route path="/" element={<Dashboard />} />
              <Route path="/servers" element={<Servers />} />
              <Route path="/servers/:id" element={<ServerDetail />} />
              <Route path="/detect" element={<Detects />} />
              <Route path="/ddns" element={<DDNSPage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AntApp>
    </ConfigProvider>
  );
}
