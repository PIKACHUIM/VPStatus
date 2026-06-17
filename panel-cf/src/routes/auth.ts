import { Hono } from "hono";
import type { Env } from "../types.js";
import { getConfig, setConfig, getTenantByUsername, getTenantById, createTenant, updateTenantLogin } from "../db/queries.js";
import { hashPassword, verifyPassword, randomBase64 } from "../utils/crypto.js";
import { signJWT, makeTokens, verifyJWT } from "../utils/jwt.js";
import * as OTPAuth from "otpauth";

const auth = new Hono<{ Bindings: Env }>();

// POST /api/auth/init
auth.post("/init", async (c) => {
  const cfg = await getConfig(c.env.DB);
  if (cfg.initialized) return c.json({ error: "Already initialized" }, 400);
  const { username, password, siteName } = await c.req.json<{ username: string; password: string; siteName?: string }>();
  if (!username || !password || password.length < 8) {
    return c.json({ error: "Invalid input" }, 400);
  }
  const encryptionKey = randomBase64(32);
  const jwtSecret = randomBase64(32);
  const registrationKey = randomBase64(24);
  await setConfig(c.env.DB, "encryptionKey", encryptionKey);
  await setConfig(c.env.DB, "jwtSecret", jwtSecret);
  await setConfig(c.env.DB, "registrationKey", registrationKey);
  await setConfig(c.env.DB, "publicDashboard", true);
  await setConfig(c.env.DB, "siteName", siteName ?? "VPStatus");
  const id = crypto.randomUUID();
  await createTenant(c.env.DB, {
    id, username, password_hash: await hashPassword(password),
    role: "admin", totp_enabled: 0,
  });
  await setConfig(c.env.DB, "initialized", true);
  return c.json({ ok: true });
});

// POST /api/auth/login
auth.post("/login", async (c) => {
  const cfg = await getConfig(c.env.DB);
  if (!cfg.initialized) return c.json({ error: "SETUP_REQUIRED" }, 503);
  const { username, password } = await c.req.json<{ username: string; password: string }>();
  const tenant = await getTenantByUsername(c.env.DB, username);
  if (!tenant || !await verifyPassword(password, tenant.password_hash)) {
    return c.json({ error: "Invalid credentials" }, 401);
  }
  await updateTenantLogin(c.env.DB, tenant.id);
  if (tenant.totp_enabled) {
    // Issue a short-lived pre-auth token
    const preToken = await signJWT({ sub: tenant.id, role: tenant.role, iat: Math.floor(Date.now()/1000), exp: Math.floor(Date.now()/1000)+300 }, cfg.jwtSecret!);
    return c.json({ requireTotp: true, preToken });
  }
  const { access, refresh } = makeTokens(tenant.id, tenant.role, cfg.jwtSecret!);
  return c.json({ accessToken: await access, refreshToken: await refresh });
});

// POST /api/auth/totp/verify
auth.post("/totp/verify", async (c) => {
  const cfg = await getConfig(c.env.DB);
  const { preToken, code } = await c.req.json<{ preToken: string; code: string }>();
  const payload = await verifyJWT(preToken, cfg.jwtSecret!);
  if (!payload) return c.json({ error: "Invalid or expired token" }, 401);
  const tenant = await getTenantById(c.env.DB, payload.sub);
  if (!tenant?.totp_secret) return c.json({ error: "TOTP not configured" }, 400);
  const totp = new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32(tenant.totp_secret) });
  if (totp.validate({ token: code, window: 1 }) === null) {
    return c.json({ error: "Invalid TOTP code" }, 401);
  }
  const { access, refresh } = makeTokens(tenant.id, tenant.role, cfg.jwtSecret!, true);
  return c.json({ accessToken: await access, refreshToken: await refresh });
});

// POST /api/auth/refresh
auth.post("/refresh", async (c) => {
  const cfg = await getConfig(c.env.DB);
  const { refreshToken } = await c.req.json<{ refreshToken: string }>();
  const payload = await verifyJWT(refreshToken, cfg.jwtSecret!);
  if (!payload) return c.json({ error: "Invalid token" }, 401);
  const { access } = makeTokens(payload.sub, payload.role, cfg.jwtSecret!, payload.totp);
  return c.json({ accessToken: await access });
});

// GET /api/auth/me  (auth required - handled in index.ts)
auth.get("/me", async (c) => {
  const payload = c.get("jwtPayload");
  const tenant = await getTenantById(c.env.DB, payload.sub);
  if (!tenant) return c.json({ error: "Not found" }, 404);
  const { password_hash, totp_secret, ...safe } = tenant;
  return c.json(safe);
});

// PUT /api/auth/me
auth.put("/me", async (c) => {
  const payload = c.get("jwtPayload");
  const { currentPassword, newPassword } = await c.req.json<{ currentPassword: string; newPassword: string }>();
  const tenant = await getTenantById(c.env.DB, payload.sub);
  if (!tenant || !await verifyPassword(currentPassword, tenant.password_hash)) {
    return c.json({ error: "Invalid password" }, 401);
  }
  if (newPassword.length < 8) return c.json({ error: "Password too short" }, 400);
  const hash = await hashPassword(newPassword);
  await c.env.DB.prepare("UPDATE tenant SET password_hash=? WHERE id=?").bind(hash, tenant.id).run();
  return c.json({ ok: true });
});

// POST /api/auth/totp/enable
auth.post("/totp/enable", async (c) => {
  const payload = c.get("jwtPayload");
  const tenant = await getTenantById(c.env.DB, payload.sub);
  if (!tenant) return c.json({ error: "Not found" }, 404);
  const { code } = await c.req.json<{ code?: string; secret?: string }>();
  let secret = (await c.req.json<{ secret?: string }>()).secret;
  if (!secret) {
    // Step 1: Generate secret
    const s = new OTPAuth.Secret();
    const totp = new OTPAuth.TOTP({ issuer: "VPStatus", label: tenant.username, secret: s });
    return c.json({ secret: s.base32, uri: totp.toString() });
  }
  // Step 2: Verify and save
  const totp = new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32(secret) });
  if (!code || totp.validate({ token: code, window: 1 }) === null) {
    return c.json({ error: "Invalid code" }, 400);
  }
  await c.env.DB.prepare("UPDATE tenant SET totp_secret=?, totp_enabled=1 WHERE id=?").bind(secret, tenant.id).run();
  return c.json({ ok: true });
});

// DELETE /api/auth/totp
auth.delete("/totp", async (c) => {
  const payload = c.get("jwtPayload");
  await c.env.DB.prepare("UPDATE tenant SET totp_secret=NULL, totp_enabled=0 WHERE id=?").bind(payload.sub).run();
  return c.json({ ok: true });
});

export default auth;
