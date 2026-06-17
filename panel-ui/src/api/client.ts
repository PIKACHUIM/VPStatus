const BASE = "";

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const token = localStorage.getItem("access_token");
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401) {
    localStorage.removeItem("access_token");
    window.location.href = "/login";
    throw new Error("Unauthorized");
  }
  const data = await res.json();
  if (!res.ok) throw new Error((data as { error?: string }).error ?? res.statusText);
  return data as T;
}

export const api = {
  get: <T>(p: string) => request<T>("GET", p),
  post: <T>(p: string, b?: unknown) => request<T>("POST", p, b),
  put: <T>(p: string, b?: unknown) => request<T>("PUT", p, b),
  del: <T>(p: string) => request<T>("DELETE", p),

  // Auth
  init: (b: { username: string; password: string; siteName?: string }) => api.post("/api/auth/init", b),
  login: (b: { username: string; password: string }) => api.post<{ accessToken?: string; refreshToken?: string; requireTotp?: boolean; preToken?: string }>("/api/auth/login", b),
  totpVerify: (b: { preToken: string; code: string }) => api.post<{ accessToken: string; refreshToken: string }>("/api/auth/totp/verify", b),
  me: () => api.get("/api/auth/me"),

  // Public
  publicServers: () => api.get<Server[]>("/api/public/servers"),
  publicServer: (id: string) => api.get<Server>(`/api/public/servers/${id}`),

  // Servers
  servers: () => api.get<Server[]>("/api/servers"),
  server: (id: string) => api.get<Server>(`/api/servers/${id}`),
  createServer: (b: Partial<Server>) => api.post<{ id: string }>("/api/servers", b),
  updateServer: (id: string, b: Partial<Server>) => api.put(`/api/servers/${id}`, b),
  deleteServer: (id: string) => api.del(`/api/servers/${id}`),

  // Detects
  detects: () => api.get<Detect[]>("/api/detect"),
  createDetect: (b: Partial<Detect>) => api.post<{ id: string }>("/api/detect", b),
  updateDetect: (id: string, b: Partial<Detect>) => api.put(`/api/detect/${id}`, b),
  deleteDetect: (id: string) => api.del(`/api/detect/${id}`),

  // DDNS
  ddnsList: () => api.get<DDNSAccount[]>("/api/ddns"),
  createDDNS: (b: Partial<DDNSAccount>) => api.post<{ id: string }>("/api/ddns", b),
  updateDDNS: (id: string, b: Partial<DDNSAccount>) => api.put(`/api/ddns/${id}`, b),
  deleteDDNS: (id: string) => api.del(`/api/ddns/${id}`),

  // Services
  firewall: (id: string) => api.get(`/api/services/${id}/firewall`),
  firewallAdd: (id: string, b: unknown) => api.post(`/api/services/${id}/firewall`, b),
  firewallDel: (id: string, rule: string) => api.del(`/api/services/${id}/firewall/${rule}`),
  tasks: (id: string) => api.get(`/api/services/${id}/tasks`),
  taskCreate: (id: string, b: unknown) => api.post(`/api/services/${id}/tasks`, b),
  taskDelete: (id: string, tid: string) => api.del(`/api/services/${id}/tasks/${tid}`),
  services: (id: string) => api.get(`/api/services/${id}/services`),
  serviceAction: (id: string, name: string, action: string) => api.post(`/api/services/${id}/services/${name}/action`, { action }),
  files: (id: string, path: string) => api.get(`/api/services/${id}/files?path=${encodeURIComponent(path)}`),
  fileDelete: (id: string, path: string) => api.del(`/api/services/${id}/files?path=${encodeURIComponent(path)}`),
  fileRename: (id: string, b: unknown) => api.post(`/api/services/${id}/files/rename`, b),

  // Config
  config: () => api.get("/api/config"),
  updateConfig: (b: unknown) => api.put("/api/config", b),
  users: () => api.get("/api/config/users"),
  createUser: (b: unknown) => api.post("/api/config/users", b),
  deleteUser: (uid: string) => api.del(`/api/config/users/${uid}`),
};

export interface Server {
  id: string; name: string; remark?: string; mode: string;
  probe_host?: string; probe_port?: number; ssh_user?: string; ssh_port?: number;
  update_interval: number; status: "online" | "offline" | "unknown";
  reported_ip?: string; hostname?: string; os_type?: string; os_name?: string; kernel?: string;
  location?: string; metrics_current?: string; metrics_history?: string;
  detect_bindings?: string; ddns_bindings?: string;
  last_report_at?: number; last_probe_at?: number;
  created_at: number; updated_at: number;
}

export interface Detect {
  id: string; name: string; type: "ping" | "tcping" | "http";
  target: string; target_port?: number; interval: number; created_at: number;
}

export interface DDNSAccount {
  id: string; name: string; platform: string; main_domain: string;
  api_key: string; api_secret?: string; min_interval: number; created_at: number;
}

export interface Metrics {
  uptime: number; cpu_usage: number; cpu_cores: number;
  ram_total: number; ram_used: number; disk_total: number; disk_used: number;
  net_in: number; net_out: number; net_in_total: number; net_out_total: number; ts: number;
}
