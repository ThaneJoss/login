export const RP = 'login.thanejoss.com';
export const ISSUER = 'https://' + RP;
export const HOME = 'https://account.thanejoss.com/login';
export const TTL = 7 * 86400;
export const now = () => Math.floor(Date.now() / 1000);
export const enc = new TextEncoder();
export const base64 = bytes => btoa(String.fromCharCode(...bytes));
export const b64url = bytes => base64(bytes).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
export const random = () => b64url(crypto.getRandomValues(new Uint8Array(32)));
export const digest = async str => b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(str))));
export const opaque = value => typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value);

export function fail(error, status = 400) {
  throw Response.json({error}, {status});
}

export function validName(value) {
  const name = typeof value === 'string' ? value.trim() : '';
  if (!name || [...name].length > 80 || /[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(name))
    fail('请输入 1 到 80 个字符，不含控制符。');
  return name;
}

export function context(req, db) {
  const cookies = new Headers();
  const jar = new Map((req.headers.get('Cookie') || '').split(/;\s*/).map(pair => pair.split('=')));
  return {
    req, db, url: new URL(req.url), cookies,
    sql: (q, ...values) => db.prepare(q).bind(...values),
    set(key, val = '', seconds = 0) {
      cookies.append('Set-Cookie', '__Host-tj_' + key + '=' + val + '; Max-Age=' + seconds + '; Path=/; Secure; HttpOnly; SameSite=Lax');
    },
    async key(key) {
      const raw = jar.get('__Host-tj_' + key);
      return opaque(raw) ? digest(raw) : null;
    }
  };
}

export async function session(c) {
  const hash = await c.key('sso');
  return hash && c.sql('SELECT s.*,u.name FROM sessions s JOIN users u ON u.id=s.user_id WHERE hash=? AND expires>?', hash, now()).first();
}

export async function freshSession(c) {
  const s = await session(c);
  if (!s || s.created_at < now() - 300) fail('请重新打开安全设置并验证身份。', 401);
  return s;
}

export async function listKeys(c, userId) {
  const rows = await c.sql('SELECT id,name,created_at,backed_up FROM passkeys WHERE user_id=? ORDER BY created_at DESC', userId).all();
  return rows.results.map(k => ({
    id:k.id, name:k.name, created_at:new Date(k.created_at*1000).toISOString(),
    backed_up:!!k.backed_up
  }));
}

export async function throttle(c, group, limit) {
  const minute = Math.floor(now()/60);
  const bucket = await digest([group,minute,c.req.headers.get('CF-Connecting-IP') || 'internal'].join('/'));
  const r = await c.sql('INSERT INTO rate_limit VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 RETURNING hits',bucket,now()+120).first();
  if (r.hits > limit) fail('请求过于频繁，请稍后重试。', 429);
}

export async function body(c, form = false) {
  const type = c.req.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase();
  if (type !== (form ? 'application/x-www-form-urlencoded' : 'application/json')) fail('不支持的数据格式。',415);
  const max = form ? 8192 : 65536;
  if (Number(c.req.headers.get('Content-Length')) > max) fail('请求过大。',413);
  const reader = c.req.body?.getReader();
  if (!reader) fail('缺少请求数据。');
  const bytes = new Uint8Array(max);
  let length = 0;
  while (true) {
    const {done,value} = await reader.read();
    if (done) break;
    if (length+value.length > max) { await reader.cancel(); fail('请求过大。',413); }
    bytes.set(value,length);
    length += value.length;
  }
  const str = new TextDecoder().decode(bytes.subarray(0,length));
  if (form) return parameters(new URLSearchParams(str));
  try {
    const json = JSON.parse(str);
    if (json && typeof json === 'object' && !Array.isArray(json)) return json;
  } catch { /* return a generic client error */ }
  fail('请求格式有误。');
}

export function parameters(params) {
  const obj = Object.create(null);
  for (const [key,value] of params) {
    if (key in obj) fail('invalid_request');
    obj[key] = value;
  }
  return obj;
}
