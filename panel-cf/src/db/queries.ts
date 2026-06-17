import type { Env, Config, Tenant, Server, Detect, DDNSAccount } from "../types.js";

export async function getConfig(db: D1Database): Promise<Partial<Config>> {
  const rows = await db.prepare("SELECT key, value FROM config").all<{key:string, value:string}>();
  const cfg: Record<string, unknown> = {};
  for (const r of rows.results) cfg[r.key] = JSON.parse(r.value);
  return cfg as Partial<Config>;
}

export async function setConfig(db: D1Database, key: string, value: unknown): Promise<void> {
  await db.prepare(
    "INSERT INTO config(key,value,updated_at) VALUES(?,?,unixepoch()) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at"
  ).bind(key, JSON.stringify(value)).run();
}

export async function getTenantByUsername(db: D1Database, username: string): Promise<Tenant | null> {
  return db.prepare("SELECT * FROM tenant WHERE username=?").bind(username).first<Tenant>();
}

export async function getTenantById(db: D1Database, id: string): Promise<Tenant | null> {
  return db.prepare("SELECT * FROM tenant WHERE id=?").bind(id).first<Tenant>();
}

export async function createTenant(db: D1Database, t: Omit<Tenant, "created_at" | "last_login_at">): Promise<void> {
  await db.prepare(
    "INSERT INTO tenant(id,username,email,password_hash,role) VALUES(?,?,?,?,?)"
  ).bind(t.id, t.username, t.email ?? null, t.password_hash, t.role).run();
}

export async function updateTenantLogin(db: D1Database, id: string): Promise<void> {
  await db.prepare("UPDATE tenant SET last_login_at=unixepoch() WHERE id=?").bind(id).run();
}

export async function listServers(db: D1Database): Promise<Server[]> {
  const r = await db.prepare("SELECT * FROM server ORDER BY created_at ASC").all<Server>();
  return r.results;
}

export async function getServer(db: D1Database, id: string): Promise<Server | null> {
  return db.prepare("SELECT * FROM server WHERE id=?").bind(id).first<Server>();
}

export async function createServer(db: D1Database, s: Server): Promise<void> {
  await db.prepare(`
    INSERT INTO server(id,name,remark,mode,probe_host,probe_port,probe_protocol,
      ssh_user,ssh_password,ssh_port,public_key,registration_token,update_interval)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)
  `).bind(
    s.id, s.name, s.remark ?? null, s.mode,
    s.probe_host ?? null, s.probe_port ?? null, s.probe_protocol ?? null,
    s.ssh_user ?? null, s.ssh_password ?? null, s.ssh_port ?? 22,
    s.public_key ?? null, s.registration_token ?? null, s.update_interval
  ).run();
}

export async function updateServer(db: D1Database, id: string, fields: Partial<Server>): Promise<void> {
  const allowed: (keyof Server)[] = [
    "name","remark","probe_host","probe_port","probe_protocol","ssh_user","ssh_password",
    "ssh_port","update_interval","status","reported_ip","hostname","os_type","os_name",
    "kernel","location","metrics_current","metrics_history","detect_bindings","detect_results",
    "ddns_bindings","ddns_results","last_probe_at","last_report_at"
  ];
  const sets: string[] = [];
  const vals: unknown[] = [];
  for (const key of allowed) {
    if (key in fields) { sets.push(`${key}=?`); vals.push(fields[key]); }
  }
  if (!sets.length) return;
  sets.push("updated_at=unixepoch()");
  vals.push(id);
  await db.prepare(`UPDATE server SET ${sets.join(",")} WHERE id=?`).bind(...vals).run();
}

export async function deleteServer(db: D1Database, id: string): Promise<void> {
  await db.prepare("DELETE FROM server WHERE id=?").bind(id).run();
}

export async function listDetects(db: D1Database): Promise<Detect[]> {
  const r = await db.prepare("SELECT * FROM detect ORDER BY created_at ASC").all<Detect>();
  return r.results;
}

export async function getDetect(db: D1Database, id: string): Promise<Detect | null> {
  return db.prepare("SELECT * FROM detect WHERE id=?").bind(id).first<Detect>();
}

export async function upsertDetect(db: D1Database, d: Detect): Promise<void> {
  await db.prepare(
    "INSERT INTO detect(id,name,type,target,target_port,interval) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,type=excluded.type,target=excluded.target,target_port=excluded.target_port,interval=excluded.interval"
  ).bind(d.id, d.name, d.type, d.target, d.target_port ?? null, d.interval).run();
}

export async function deleteDetect(db: D1Database, id: string): Promise<void> {
  await db.prepare("DELETE FROM detect WHERE id=?").bind(id).run();
}

export async function listDDNS(db: D1Database): Promise<DDNSAccount[]> {
  const r = await db.prepare("SELECT * FROM ddnsgo ORDER BY created_at ASC").all<DDNSAccount>();
  return r.results;
}

export async function getDDNS(db: D1Database, id: string): Promise<DDNSAccount | null> {
  return db.prepare("SELECT * FROM ddnsgo WHERE id=?").bind(id).first<DDNSAccount>();
}

export async function upsertDDNS(db: D1Database, d: DDNSAccount): Promise<void> {
  await db.prepare(
    "INSERT INTO ddnsgo(id,name,platform,main_domain,api_key,api_secret,min_interval) VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,platform=excluded.platform,main_domain=excluded.main_domain,api_key=excluded.api_key,api_secret=excluded.api_secret,min_interval=excluded.min_interval"
  ).bind(d.id, d.name, d.platform, d.main_domain, d.api_key, d.api_secret ?? null, d.min_interval).run();
}

export async function deleteDDNS(db: D1Database, id: string): Promise<void> {
  await db.prepare("DELETE FROM ddnsgo WHERE id=?").bind(id).run();
}
