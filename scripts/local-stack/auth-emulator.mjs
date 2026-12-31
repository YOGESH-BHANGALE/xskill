// Development stand-in for Supabase Auth's HTTP API, covering only what this app
// uses. It exists because Supabase's local stack needs Docker. NEVER deploy it:
// it auto-confirms sign-ups and prints password-reset links instead of emailing.
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { jwtVerify, SignJWT } from "jose";

const TTL = 3600;
const hashPassword = (pw, salt = randomBytes(16).toString("hex")) => `${salt}:${scryptSync(pw, salt, 32).toString("hex")}`;
const checkPassword = (pw, stored) => {
  const [salt, hash] = (stored ?? ":").split(":");
  if (!hash) return false;
  return timingSafeEqual(Buffer.from(hash, "hex"), scryptSync(pw, salt, 32));
};
class AuthError extends Error {
  constructor(status, code, msg) {
    super(msg);
    this.status = status;
    this.code = code;
  }
}
const publicUser = (u) => ({
  id: u.id, aud: "authenticated", role: "authenticated", email: u.email, phone: "",
  email_confirmed_at: u.email_confirmed_at, confirmed_at: u.email_confirmed_at, last_sign_in_at: u.last_sign_in_at,
  app_metadata: u.raw_app_meta_data, user_metadata: u.raw_user_meta_data, identities: [], created_at: u.created_at, updated_at: u.updated_at,
});

export function createAuthEmulator({ pool, jwtSecret, baseUrl }) {
  const secret = new TextEncoder().encode(jwtSecret);
  const flows = new Map(); // one-time codes, in memory
  const inbox = [];
  const fakeGoogle = process.env.XSKILL_STACK === "e2e"; // browser tests only: an invented Google account, no contact with Google
  const one = async (sql, args) => (await pool.query(sql, args)).rows[0];

  async function issue(user, session) {
    const refresh = randomBytes(24).toString("base64url");
    const s = session
      ? await one("update auth.sessions set refresh_token=$2 where id=$1 returning *", [session.id, refresh])
      : await one("insert into auth.sessions (user_id, refresh_token) values ($1,$2) returning *", [user.id, refresh]);
    if (!session) user = await one("update auth.users set last_sign_in_at=now() where id=$1 returning *", [user.id]);
    const access_token = await new SignJWT({ role: "authenticated", email: user.email, session_id: s.id, aal: "aal1" })
      .setProtectedHeader({ alg: "HS256", typ: "JWT" })
      .setSubject(user.id).setAudience("authenticated").setIssuer(`${baseUrl}/auth/v1`)
      .setIssuedAt().setExpirationTime(`${TTL}s`).sign(secret);
    return { access_token, token_type: "bearer", expires_in: TTL, expires_at: Math.floor(Date.now() / 1000) + TTL, refresh_token: refresh, user: publicUser(user) };
  }
  async function claims(req) {
    try {
      return (await jwtVerify((req.headers.authorization ?? "").replace(/^Bearer /i, ""), secret)).payload;
    } catch {
      throw new AuthError(401, "bad_jwt", "invalid JWT");
    }
  }
  async function currentUser(req) {
    const c = await claims(req);
    const u = await one("select u.*, s.id as sid from auth.users u join auth.sessions s on s.user_id=u.id and s.id=$2 where u.id=$1", [c.sub, c.session_id]);
    if (!u) throw new AuthError(403, "session_not_found", "Session from session_id claim in JWT does not exist");
    return u;
  }
  const requireService = async (req) => {
    if ((await claims(req)).role !== "service_role") throw new AuthError(403, "not_admin", "User not allowed");
  };
  async function createUser({ email, password, meta }) {
    email = String(email ?? "").trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new AuthError(400, "validation_failed", "Unable to validate email address: invalid format");
    if (String(password ?? "").length < 8) throw new AuthError(422, "weak_password", "Password should be at least 8 characters.");
    try {
      return await one("insert into auth.users (email, encrypted_password, email_confirmed_at, raw_user_meta_data) values ($1,$2,now(),$3) returning *",
        [email, hashPassword(password), meta ?? {}]);
    } catch (e) {
      if (e.code === "23505") throw new AuthError(422, "user_already_exists", "User already registered");
      throw e;
    }
  }

  const routes = {
    "GET /health": async () => ({ name: "xskill-auth-emulator" }),
    "GET /settings": async () => ({ external: { email: true, google: fakeGoogle }, disable_signup: false, mailer_autoconfirm: true }),
    "GET /.well-known/jwks.json": async () => ({ keys: [] }),
    "GET /inbox": async () => inbox,
    "POST /signup": async (_, b) => issue(await createUser({ email: b.email, password: b.password, meta: b.data })),
    "POST /token": async (_, b, q) => {
      const grant = q.get("grant_type");
      if (grant === "password") {
        const u = await one("select * from auth.users where email=$1", [String(b.email ?? "").toLowerCase()]);
        if (!u || !checkPassword(String(b.password ?? ""), u.encrypted_password)) throw new AuthError(400, "invalid_credentials", "Invalid login credentials");
        return issue(u);
      }
      if (grant === "refresh_token") {
        const s = await one("select * from auth.sessions where refresh_token=$1", [b.refresh_token]);
        if (!s) throw new AuthError(400, "refresh_token_not_found", "Invalid Refresh Token: Refresh Token Not Found");
        return issue(await one("select * from auth.users where id=$1", [s.user_id]), s);
      }
      if (grant === "pkce") {
        const f = flows.get(b.auth_code);
        flows.delete(b.auth_code);
        const challenge = createHash("sha256").update(String(b.code_verifier ?? "")).digest("base64url");
        if (!f || f.expires < Date.now() || (f.challenge && f.challenge !== challenge && f.challenge !== b.code_verifier))
          throw new AuthError(404, "flow_state_not_found", "invalid flow state, no valid flow state found");
        return issue(await one("select * from auth.users where id=$1", [f.userId]));
      }
      throw new AuthError(400, "validation_failed", "unsupported_grant_type");
    },
    "GET /user": async (req) => publicUser(await currentUser(req)),
    "PUT /user": async (req, b) => {
      const u = await currentUser(req);
      if (b.password !== undefined && String(b.password).length < 8) throw new AuthError(422, "weak_password", "Password should be at least 8 characters.");
      const next = await one("update auth.users set encrypted_password=coalesce($2,encrypted_password), raw_user_meta_data=raw_user_meta_data||$3, updated_at=now() where id=$1 returning *",
        [u.id, b.password ? hashPassword(b.password) : null, b.data ?? {}]);
      return publicUser(next);
    },
    "POST /logout": async (req, _, q) => {
      const u = await currentUser(req);
      if (q.get("scope") === "local") await pool.query("delete from auth.sessions where id=$1", [u.sid]);
      else if (q.get("scope") === "others") await pool.query("delete from auth.sessions where user_id=$1 and id<>$2", [u.id, u.sid]);
      else await pool.query("delete from auth.sessions where user_id=$1", [u.id]);
      return null;
    },
    "POST /recover": async (_, b, q) => {
      const u = await one("select * from auth.users where email=$1", [String(b.email ?? "").toLowerCase()]);
      if (u) {
        const token = randomBytes(24).toString("base64url");
        flows.set(token, { userId: u.id, challenge: b.code_challenge, expires: Date.now() + 3600_000 });
        const link = `${baseUrl}/auth/v1/verify?token=${token}&type=recovery&redirect_to=${encodeURIComponent(q.get("redirect_to") ?? "")}`;
        inbox.unshift({ to: u.email, subject: "Reset your password", link, at: new Date().toISOString() });
        inbox.length = Math.min(inbox.length, 50);
        console.log(`[mail] password reset for ${u.email}\n       ${link}`);
      }
      return {};
    },
    "GET /verify": async (_, __, q) => {
      const f = flows.get(q.get("token"));
      flows.delete(q.get("token"));
      const to = new URL(q.get("redirect_to") || "http://localhost:3000");
      if (!["localhost", "127.0.0.1"].includes(to.hostname)) throw new AuthError(400, "validation_failed", "redirect not allowed");
      if (!f || f.expires < Date.now()) to.searchParams.set("error", "access_denied");
      else {
        const code = randomBytes(24).toString("base64url");
        flows.set(code, { ...f, expires: Date.now() + 300_000 });
        to.searchParams.set("code", code);
      }
      return { redirect: to.toString() };
    },
    "GET /authorize": async (_, __, q) => {
      if (!fakeGoogle || q.get("provider") !== "google") throw new AuthError(400, "validation_failed", "Unsupported provider: provider is not enabled");
      const to = new URL(q.get("redirect_to"));
      if (!["localhost", "127.0.0.1"].includes(to.hostname)) throw new AuthError(400, "validation_failed", "redirect not allowed");
      const id = randomBytes(4).toString("hex");
      const u = await createUser({ email: `google-${id}@test.example`, password: randomBytes(24).toString("hex"), meta: { full_name: `Google Person ${id}` } });
      await pool.query("update auth.users set raw_app_meta_data=$2 where id=$1", [u.id, { provider: "google", providers: ["google"] }]);
      const code = randomBytes(24).toString("base64url");
      flows.set(code, { userId: u.id, challenge: q.get("code_challenge"), expires: Date.now() + 300_000 });
      to.searchParams.set("code", code);
      return { redirect: to.toString() };
    },
    "GET /admin/users": async (req, _b, query) => {
      await requireService(req);
      const [page, size] = [Number(query.get("page") || 1), Number(query.get("per_page") || 50)];
      const { rows } = await pool.query("select * from auth.users order by created_at, id limit $1 offset $2", [size, (page - 1) * size]);
      return { aud: "authenticated", users: rows.map((u) => ({ ...publicUser(u), identities: [{ id: u.id, user_id: u.id, provider: "email", identity_data: { sub: u.id, email: u.email }, created_at: u.created_at }] })) };
    },
    "POST /admin/users": async (req, b) => {
      await requireService(req);
      return publicUser(await createUser({ email: b.email, password: b.password, meta: b.user_metadata }));
    },
  };

  return async function handle(req, path, query, body) {
    const route = routes[`${req.method} ${path}`];
    if (!route) return { status: 404, body: { code: 404, error_code: "not_found", msg: `Not emulated: ${req.method} ${path}` } };
    try {
      const out = await route(req, body ?? {}, query);
      if (out?.redirect) return { status: 302, headers: { location: out.redirect } };
      return { status: out === null ? 204 : 200, body: out };
    } catch (e) {
      if (e instanceof AuthError) return { status: e.status, body: { code: e.status, error_code: e.code, msg: e.message } };
      console.error("[auth]", e);
      return { status: 500, body: { code: 500, error_code: "unexpected_failure", msg: "Internal error" } };
    }
  };
}
