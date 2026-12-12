import { page } from './view.js';
import script from './client.js?raw';
import { context, ISSUER, HOME, session, listKeys, fail, body, throttle, now } from './common.js';
import { metadata, parseAuthorize, startFlow, issue, token, revoke, profile } from './oauth.js';
import { options, verify, remove } from './webauthn.js';

const html = props => new Response(page(props),{headers:{'Content-Type':'text/html; charset=utf-8'}});
const javascript = () => new Response(script,{headers:{'Content-Type':'text/javascript; charset=utf-8'}});
const redirect = location => new Response(null,{status:303,headers:{location}});
const missing = () => new Response('Not Found',{status:404});

async function route(c, ctx) {
  const path = c.url.pathname;
  const method = c.req.method;
  if (c.url.origin !== ISSUER) return missing();

  if (method === 'GET' || method === 'HEAD') {
    if (path === '/health') return Response.json({ok:!!await c.sql('SELECT 1 FROM users LIMIT 1').all()});
    if (path === '/client.js') return javascript();
    if (path === '/.well-known/oauth-authorization-server') return Response.json(metadata);
    if (path === '/oauth/userinfo') return profile(c);
    if (path === '/oauth/authorize') {
      const request = parseAuthorize(c.url);
      await throttle(c,'authorize',90);
      const s = await session(c);
      if (s) return redirect(await issue(c,s.hash,request));
      return html({mode:'login',client:await startFlow(c,request)});
    }
    if (path === '/security') {
      const s = await session(c);
      if (!s || s.created_at < now()-300) {
        await throttle(c,'security',30);
        return html({mode:'login',client:await startFlow(c,{security:true}),
          error:s?'请重新验证身份，再管理通行密钥。':''});
      }
      return html({mode:'security',name:s.name,keys:await listKeys(c,s.user_id)});
    }
    if (path === '/') {
      if (await session(c)) return redirect(HOME);
      c.set('flow');
      return html({mode:'login',client:'账户中心'});
    }
    return missing();
  }
  if (method !== 'POST') return missing();
  if (path === '/oauth/token') return token(c);
  if (path === '/oauth/revoke') return revoke(c);
  if (path === '/oauth/profile') return profile(c,true);

  if (c.req.headers.get('Origin') !== ISSUER) fail('请从登录页面继续。',403);
  if (path === '/api/options') {
    if (Math.random() < 0.05) {
      ctx.waitUntil(c.db.batch(['flows','sessions','ceremonies','codes','rate_limit']
        .map(table => c.sql('DELETE FROM '+table+' WHERE expires<=?',now()))));
    }
    return options(c,await body(c));
  }
  if (path === '/api/verify') return verify(c,await body(c));
  if (path === '/api/remove') return remove(c,await body(c));
  if (path === '/api/logout') {
    const hash = await c.key('sso');
    if (hash) await c.sql('DELETE FROM sessions WHERE hash=?',hash).run();
    for (const key of ['sso','flow','ceremony']) c.set(key);
    return Response.json({redirect:'/'});
  }
  return missing();
}

export default {
  async fetch(req, env, ctx) {
    const c = context(req,env.DB);
    let response;
    try {
      response = await route(c,ctx);
    } catch (e) {
      if (e instanceof Response) response = e;
      else {
        console.error({event:'identity_failure',type:e?.name});
        response = Response.json({error:'登录服务暂时不可用，请稍后再试。'},{status:503});
      }
    }
    const h = response.headers;
    for (const cookie of c.cookies.getSetCookie()) h.append('Set-Cookie',cookie);
    h.set('Cache-Control','private, no-store');
    h.set('Pragma','no-cache');
    h.set('X-Frame-Options','DENY');
    h.set('X-Content-Type-Options','nosniff');
    h.set('Referrer-Policy','no-referrer');
    h.set('Strict-Transport-Security','max-age=31536000');
    h.set('Cross-Origin-Opener-Policy','same-origin');
    h.set('Cross-Origin-Resource-Policy','same-origin');
    h.set('Content-Security-Policy',"default-src 'none'; base-uri 'none'; frame-ancestors 'none'; connect-src 'self'; script-src 'self'; style-src 'unsafe-inline'; form-action 'self'; img-src 'self' data:");
    h.set('Permissions-Policy','camera=(), microphone=(), geolocation=(), publickey-credentials-get=(self), publickey-credentials-create=(self)');
    return response;
  }
};
