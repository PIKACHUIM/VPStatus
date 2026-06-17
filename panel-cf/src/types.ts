export interface Env {
  DB: D1Database;
  KV: KVNamespace;
  TERMINAL_DO: DurableObjectNamespace;
  FILE_DO: DurableObjectNamespace;
  ENVIRONMENT: string;
}

export interface Config {
  initialized: boolean;
  jwtSecret: string;
  encryptionKey: string; // base64 AES-256 key
  registrationKey: string;
  publicDashboard: boolean;
  siteName: string;
}

export interface Tenant {
  id: string;
  username: string;
  email?: string;
  password_hash: string;
  totp_secret?: string;
  totp_enabled: number;
  role: string;
  created_at: number;
  last_login_at?: number;
}

export type ServerMode =
  | "active_ssh" | "active_tcp" | "active_udp"
  | "active_icmp" | "active_http" | "passive";

export interface Server {
  id: string;
  name: string;
  remark?: string;
  mode: ServerMode;
  probe_host?: string;
  probe_port?: number;
  probe_protocol?: string;
  ssh_user?: string;
  ssh_password?: string; // encrypted
  ssh_port?: number;
  public_key?: string;
  registration_token?: string;
  update_interval: number;
  last_probe_at?: number;
  last_report_at?: number;
  status: "online" | "offline" | "unknown";
  reported_ip?: string;
  hostname?: string;
  os_type?: string;
  os_name?: string;
  kernel?: string;
  location?: string; // JSON {lat, lon, country}
  metrics_current?: string; // JSON
  metrics_history?: string; // JSON array
  detect_bindings?: string; // JSON string[]
  detect_results?: string; // JSON
  ddns_bindings?: string; // JSON
  ddns_results?: string; // JSON
  created_at: number;
  updated_at: number;
}

export interface Metrics {
  uptime: number;
  cpu_usage: number;
  cpu_cores: number;
  ram_total: number;
  ram_used: number;
  disk_total: number;
  disk_used: number;
  net_in: number;  // bytes/s
  net_out: number;
  net_in_total: number;
  net_out_total: number;
  load_1?: number;
  load_5?: number;
  load_15?: number;
  ts: number; // unix timestamp
}

export interface Detect {
  id: string;
  name: string;
  type: "ping" | "tcping" | "http";
  target: string;
  target_port?: number;
  interval: number;
  created_at: number;
}

export interface DDNSAccount {
  id: string;
  name: string;
  platform: "cloudflare" | "dynv6" | "dnspod" | "aliyun";
  main_domain: string;
  api_key: string; // encrypted
  api_secret?: string; // encrypted
  min_interval: number;
  created_at: number;
}

export interface DDNSBinding {
  ddns_id: string;
  protocol: "v4" | "v6";
  subdomain: string;
  ip_source: "reported" | "opendns" | "ifconfig";
}

export interface AgentCommand {
  id: string;
  type: "exec" | "firewall_list" | "firewall_add" | "firewall_del"
      | "cron_list" | "cron_set" | "service_list" | "service_action"
      | "file_list" | "file_read" | "file_write" | "file_delete" | "file_rename"
      | "terminal_open" | "detect" | "ddns_update";
  payload: unknown;
  created_at: number;
}
