// Discord sign-in and progress storage for the MAT187 textbook.
// Variables: SITE (textbook address), DISCORD_CLIENT_ID. D1 binding: DB. PKCE replaces the Discord client secret.
const MINUTE = 60_000, DAY = 86_400_000;
const SESSION = 90 * DAY, MAX_BYTES = 900_000;
const encoder = new TextEncoder();
const hex = buffer => [...new Uint8Array(buffer)].map(b => b.toString(16).padStart(2, '0')).join('');
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const sha256 = async text => hex(await crypto.subtle.digest('SHA-256', encoder.encode(text)));
const key = secret => crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
const sign = async (secret, text) => hex(await crypto.subtle.sign('HMAC', await key(secret), encoder.encode(text)));
const fromHex = s => new Uint8Array(s.match(/../g).map(b => parseInt(b, 16)));
class Problem extends Error { constructor(status, message) { super(message); this.status = status } }

let stateKey;
async function signingKey(env) {
  return stateKey ??= (await env.DB.prepare("SELECT value FROM mat187_keys WHERE name = 'state'").first()).value;
}
// State is signed, so starting a sign-in never writes to the database.
async function readState(env, state) {
  const [challenge, expires, mac] = String(state).split('.');
  if (!/^[0-9a-f]{64}$/.test(challenge) || !/^[0-9a-f]{64}$/.test(mac || '') || !(+expires > Date.now())) return null;
  const ok = await crypto.subtle.verify('HMAC', await key(await signingKey(env)), fromHex(mac), encoder.encode('state:' + challenge + '.' + expires));
  return ok ? challenge : null;
}
const pkceVerifier = async (env, state) => sign(await signingKey(env), 'pkce:' + state);
const base64url = buffer => btoa(String.fromCharCode(...new Uint8Array(buffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function login(url, env) {
  const challenge = url.searchParams.get('challenge') || '';
  if (!/^[0-9a-f]{64}$/.test(challenge)) throw new Problem(400, 'Start signing in from the textbook.');
  const expires = Date.now() + 10 * MINUTE;
  const state = challenge + '.' + expires + '.' + await sign(await signingKey(env), 'state:' + challenge + '.' + expires);
  const verifier = await pkceVerifier(env, state);
  return Response.redirect('https://discord.com/oauth2/authorize?' + new URLSearchParams({
    response_type: 'code', client_id: env.DISCORD_CLIENT_ID, scope: 'identify', state, redirect_uri: url.origin + '/callback',
    code_challenge: base64url(await crypto.subtle.digest('SHA-256', encoder.encode(verifier))), code_challenge_method: 'S256'
  }), 302);
}

async function callback(url, env) {
  const back = fragment => Response.redirect(env.SITE + '#' + fragment, 302);
  const state = url.searchParams.get('state'), code = url.searchParams.get('code');
  const challenge = await readState(env, state);
  if (!challenge) return back('login-error=expired');
  if (!code) return back('login-error=denied');
  const api = env.DISCORD_API || 'https://discord.com/api/v10';
  const reply = await fetch(api + '/oauth2/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code', code, redirect_uri: url.origin + '/callback', client_id: env.DISCORD_CLIENT_ID,
      code_verifier: await pkceVerifier(env, state)
    })
  });
  if (!reply.ok) { console.error('Discord token exchange failed', reply.status); return back('login-error=discord') }
  const { access_token } = await reply.json();
  const me = await fetch(api + '/users/@me', { headers: { Authorization: 'Bearer ' + access_token } });
  if (!me.ok) { console.error('Discord profile request failed', me.status); return back('login-error=discord') }
  // The Discord token is dropped here. Only the id and display name are kept.
  const user = await me.json(), name = String(user.global_name || user.username).slice(0, 80), ticket = random(), now = Date.now();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM mat187_tickets WHERE expires_at < ?').bind(now),
    env.DB.prepare('DELETE FROM mat187_sessions WHERE expires_at < ?').bind(now),
    env.DB.prepare('INSERT INTO mat187_users (id, name, updated_at) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET name = excluded.name').bind(user.id, name, now),
    env.DB.prepare('INSERT INTO mat187_tickets VALUES (?, ?, ?, ?)').bind(await sha256(ticket), user.id, challenge, now + 2 * MINUTE)
  ]);
  return back('login=' + ticket);
}

// Swap a ticket for a session. Only the browser that started the sign-in knows the verifier.
async function openSession(request, env) {
  const { ticket, verifier } = await body(request);
  if (typeof ticket !== 'string' || typeof verifier !== 'string') throw new Problem(400, 'Missing ticket.');
  const row = await env.DB.prepare('DELETE FROM mat187_tickets WHERE hash = ? AND challenge = ? AND expires_at > ? RETURNING user_id')
    .bind(await sha256(ticket), await sha256(verifier), Date.now()).first();
  if (!row) throw new Problem(401, 'This sign-in expired. Please try again.');
  const token = random();
  await env.DB.prepare('INSERT INTO mat187_sessions VALUES (?, ?, ?)').bind(await sha256(token), row.user_id, Date.now() + SESSION).run();
  return json({ token, ...await progress(env, row.user_id) });
}
async function authorize(request, env) {
  const token = /^Bearer ([0-9a-f]{64})$/.exec(request.headers.get('Authorization') || '')?.[1];
  const hash = token && await sha256(token), now = Date.now();
  const row = hash && await env.DB.prepare('SELECT user_id, expires_at FROM mat187_sessions WHERE hash = ? AND expires_at > ?').bind(hash, now).first();
  if (!row) throw new Problem(401, 'Please sign in again.');
  // Extend an active session at most once a day.
  if (row.expires_at < now + SESSION - DAY) await env.DB.prepare('UPDATE mat187_sessions SET expires_at = ? WHERE hash = ?').bind(now + SESSION, hash).run();
  return { id: row.user_id, hash };
}
async function progress(env, id) {
  const row = await env.DB.prepare('SELECT id, name, version, data FROM mat187_users WHERE id = ?').bind(id).first();
  if (!row) throw new Problem(401, 'Please sign in again.');
  return { user: { id: row.id, name: row.name }, version: row.version, data: JSON.parse(row.data) };
}
async function body(request) {
  const text = await request.text();
  if (encoder.encode(text).length > MAX_BYTES) throw new Problem(413, 'Your saved progress is too large.');
  try { const value = JSON.parse(text); if (value && typeof value === 'object') return value } catch { }
  throw new Problem(400, 'Invalid request.');
}
// Save only if nobody saved since the version the browser last saw. Otherwise return the newer copy to merge.
async function save(request, env, id) {
  const { version, data } = await body(request);
  if (!Number.isInteger(version) || !data || typeof data !== 'object' || Array.isArray(data)) throw new Problem(400, 'Invalid request.');
  const done = await env.DB.prepare('UPDATE mat187_users SET data = ?, version = version + 1, updated_at = ? WHERE id = ? AND version = ?')
    .bind(JSON.stringify(data), Date.now(), id, version).run();
  return done.meta.changes ? json({ version: version + 1 }) : json(await progress(env, id), 409);
}
const json = (value, status = 200) => Response.json(value, { status, headers: { 'Cache-Control': 'no-store' } });

async function route(request, env) {
  const url = new URL(request.url), call = request.method + ' ' + url.pathname;
  if (call === 'GET /login') return login(url, env);
  if (call === 'GET /callback') return callback(url, env);
  if (call === 'POST /session') return openSession(request, env);
  if (!['GET /progress', 'PUT /progress', 'DELETE /session', 'DELETE /account'].includes(call)) throw new Problem(404, 'Not found.');
  const { id, hash } = await authorize(request, env);
  if (call === 'GET /progress') return json(await progress(env, id));
  if (call === 'PUT /progress') return save(request, env, id);
  if (call === 'DELETE /session') await env.DB.prepare('DELETE FROM mat187_sessions WHERE hash = ?').bind(hash).run();
  else await env.DB.batch(['sessions WHERE user_id', 'tickets WHERE user_id', 'users WHERE id'].map(t => env.DB.prepare(`DELETE FROM mat187_${t} = ?`).bind(id)));
  return json({ ok: true });
}
export default {
  async fetch(request, env) {
    const site = new URL(env.SITE).origin, cors = { 'Access-Control-Allow-Origin': site, Vary: 'Origin' };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors, 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '86400' } });
    let reply;
    try { reply = await route(request, env) }
    catch (e) {
      if (!(e instanceof Problem)) console.error(e);
      reply = json({ error: e instanceof Problem ? e.message : 'Something went wrong.' }, e.status || 500);
    }
    const out = new Response(reply.body, reply);
    for (const [name, value] of Object.entries(cors)) out.headers.set(name, value);
    out.headers.set('Referrer-Policy', 'no-referrer');
    return out;
  }
};
