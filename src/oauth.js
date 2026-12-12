import { ISSUER, HOME, digest, opaque, now, random, listKeys, parameters, body, validName, fail } from './common.js';

const clients = new Map([
  ['account', {label:'账户中心', redirect:'https://account.thanejoss.com/oauth/callback', scope:'profile usage:read'}],
  ['logicmap', {label:'LogicMap 论文工作台', redirect:'https://paper.thanejoss.com/api/auth/callback', scope:'profile'}],
  ['file-transfer', {label:'文件中转站', redirect:'https://file.thanejoss.com/api/auth/callback', scope:'profile'}]
]);

export const metadata = {
  issuer: ISSUER,
  authorization_endpoint: ISSUER+'/oauth/authorize',
  token_endpoint: ISSUER+'/oauth/token',
  revocation_endpoint: ISSUER+'/oauth/revoke',
  userinfo_endpoint: ISSUER+'/oauth/userinfo',
  response_types_supported: ['code'],
  grant_types_supported: ['authorization_code'],
  token_endpoint_auth_methods_supported: ['none'],
  code_challenge_methods_supported: ['S256'],
  scopes_supported: ['profile','usage:read']
};

export function parseAuthorize(url) {
  const q = parameters(url.searchParams);
  const client = clients.get(q.client_id);
  if (!client || q.redirect_uri !== client.redirect) fail('invalid_request');
  if (q.response_type !== 'code') fail('unsupported_response_type');
  if (!/^[A-Za-z0-9._~-]{16,256}$/.test(q.state || '') || q.code_challenge_method !== 'S256' || !opaque(q.code_challenge)) fail('invalid_request');
  if (q.scope !== client.scope) fail('invalid_scope');
  return {client:q.client_id, state:q.state, challenge:q.code_challenge};
}

export async function startFlow(c, request) {
  const key = random();
  await c.sql('INSERT INTO flows VALUES (?,?,?)',await digest(key),JSON.stringify(request),now()+600).run();
  c.set('flow',key,600);
  return flowName(request);
}

export async function pending(c, hash) {
  const row = hash && await c.sql('DELETE FROM flows WHERE hash=? AND expires>? RETURNING request',hash,now()).first();
  return row ? JSON.parse(row.request) : null;
}

function flowName(request) {
  return clients.get(request?.client)?.label || (request?.security ? '安全设置' : '账户中心');
}

export async function issue(c, sessionHash, request) {
  c.set('flow');
  if (request?.security) return ISSUER + '/security';
  if (!request?.client) return HOME;
  const client = clients.get(request.client);
  const code = random();
  await c.sql('INSERT INTO codes VALUES(?,?,?,?,?,?,?)',await digest(code),sessionHash,
    request.client,client.redirect,client.scope,request.challenge,now()+60).run();
  const target = new URL(client.redirect);
  target.searchParams.set('state',request.state);
  target.searchParams.set('code',code);
  return target.href;
}

export async function token(c) {
  const p = await body(c,true);
  if (p.grant_type !== 'authorization_code') fail('unsupported_grant_type');
  const client = clients.get(p.client_id);
  if (!client || client.redirect !== p.redirect_uri || !opaque(p.code) ||
      !/^[A-Za-z0-9._~-]{43,128}$/.test(p.code_verifier || '')) fail('invalid_grant');
  const code = await c.sql(
    'DELETE FROM codes WHERE hash=? AND client=? AND redirect_uri=? AND challenge=? AND expires>? RETURNING session_hash,scope',
    await digest(p.code),p.client_id,p.redirect_uri,await digest(p.code_verifier),now()
  ).first();
  if (!code) fail('invalid_grant');
  const s = await c.sql('SELECT expires FROM sessions WHERE hash=? AND expires>?',code.session_hash,now()).first();
  if (!s) fail('invalid_grant');
  const access = random();
  await c.sql('INSERT INTO tokens VALUES (?,?,?,?)',await digest(access),code.session_hash,p.client_id,code.scope).run();
  return Response.json({access_token:access,token_type:'Bearer',expires_in:s.expires-now(),scope:code.scope});
}

export async function revoke(c) {
  const {token} = await body(c,true);
  if (opaque(token))
    await c.sql('DELETE FROM sessions WHERE hash=(SELECT session_hash FROM tokens WHERE hash=?)',await digest(token)).run();
  return new Response(null,{status:200});
}

export async function profile(c, edit = false) {
  const bearer = /^Bearer ([\w-]{43})$/i.exec(c.req.headers.get('Authorization') || '')?.[1];
  const user = bearer && await c.sql(
    'SELECT u.id,u.name,u.created_at,t.client,t.scope FROM tokens t JOIN sessions s ON s.hash=t.session_hash JOIN users u ON s.user_id=u.id WHERE t.hash=? AND s.expires>?',
    await digest(bearer),now()
  ).first();
  if (!user) throw Response.json({error:'invalid_token'},{status:401,headers:{'WWW-Authenticate':'Bearer'}});
  if (edit) {
    if (user.client !== 'account') fail('无权修改账户。',403);
    const name = validName((await body(c)).name);
    await c.sql('UPDATE users SET name=? WHERE id=?',name,user.id).run();
    return Response.json({name});
  }
  const data = {sub:user.id,name:user.name,created_at:new Date(user.created_at*1000).toISOString(),
    client_id:user.client,scope:user.scope};
  if (user.client === 'account') data.passkeys = (await listKeys(c,user.id)).map(({id,...key})=>key);
  return Response.json(data);
}
