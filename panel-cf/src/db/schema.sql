-- VPStatus D1 Schema v1

CREATE TABLE IF NOT EXISTS config (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS tenant (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  email TEXT,
  password_hash TEXT NOT NULL,
  totp_secret TEXT,
  totp_enabled INTEGER NOT NULL DEFAULT 0,
  role TEXT NOT NULL DEFAULT 'viewer',
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  last_login_at INTEGER
);

CREATE TABLE IF NOT EXISTS server (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  remark TEXT,
  mode TEXT NOT NULL,
  probe_host TEXT,
  probe_port INTEGER,
  probe_protocol TEXT,
  ssh_user TEXT,
  ssh_password TEXT,
  ssh_port INTEGER DEFAULT 22,
  public_key TEXT,
  registration_token TEXT,
  update_interval INTEGER NOT NULL DEFAULT 60,
  last_probe_at INTEGER,
  last_report_at INTEGER,
  status TEXT NOT NULL DEFAULT 'unknown',
  reported_ip TEXT,
  hostname TEXT,
  os_type TEXT,
  os_name TEXT,
  kernel TEXT,
  location TEXT,
  metrics_current TEXT,
  metrics_history TEXT DEFAULT '[]',
  detect_bindings TEXT DEFAULT '[]',
  detect_results TEXT DEFAULT '{}',
  ddns_bindings TEXT DEFAULT '[]',
  ddns_results TEXT DEFAULT '{}',
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS detect (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  target TEXT NOT NULL,
  target_port INTEGER,
  interval INTEGER NOT NULL DEFAULT 60,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS ddnsgo (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  platform TEXT NOT NULL,
  main_domain TEXT NOT NULL,
  api_key TEXT NOT NULL,
  api_secret TEXT,
  min_interval INTEGER NOT NULL DEFAULT 300,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_server_status ON server(status);
CREATE INDEX IF NOT EXISTS idx_server_mode ON server(mode);
