import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { build } from 'esbuild';
import { digest, random, now, ISSUER } from '../src/common.js';

const bundle = await build({
  bundle:true, write:false, format:'esm', platform:'browser', entryPoints:['src/index.js'],
  plugins:[{name:'raw-client', setup(builder) {
    builder.onResolve({filter:/client\.js\?raw$/},()=>({path:'client',namespace:'raw'}));
    builder.onLoad({filter:/.*/,namespace:'raw'},()=>({contents:readFileSync('src/client.js','utf8'),loader:'text'}));
  }}]
});
const {default:app} = await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));

async function setup(t) {
  const db = new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec(readFileSync('migrations/0001.sql','utf8'));
  const env = {DB:{
    prepare:sql=>({bind:(...args)=>({
      first:async()=>db.prepare(sql).get(...args),
      all:async()=>({results:db.prepare(sql).all(...args)}),
      run:async()=>db.prepare(sql).run(...args)
    })}),
    batch:queries=>Promise.all(queries.map(q=>q.run()))
  }};
  const req = (path,init={})=>app.fetch(new Request(ISSUER+path,init),env,{waitUntil:()=>{}});
  const sso = random();
  db.prepare("INSERT INTO users VALUES ('alice','Alice',?)").run(now());
  db.prepare("INSERT INTO sessions VALUES (?,'alice',?,?)").run(await digest(sso),now(),now()+600);
  const cookie='__Host-tj_sso='+sso;
  const auth = async(overrides={})=>{
    const verifier=random(), state=random();
    const args={client_id:'file-transfer',redirect_uri:'https://file.thanejoss.com/api/auth/callback',
      state,code_challenge:await digest(verifier),code_challenge_method:'S256',response_type:'code',scope:'profile',...overrides};
    const result=await req('/oauth/authorize?'+new URLSearchParams(args),{headers:{cookie}});
    const params=result.ok || !result.headers.get('location') ? null : new URL(result.headers.get('location')).searchParams;
    if (params) assert.equal(params.get('state'),state);
    return {result, grant:{code:params?.get('code'),client_id:args.client_id,redirect_uri:args.redirect_uri,code_verifier:verifier,grant_type:'authorization_code'}};
  };
  const token=data=>req('/oauth/token',{method:'POST',body:new URLSearchParams(data)});
  return {db,req,auth,token,cookie};
}

test('only exact callbacks, registered clients, scopes and S256',async t=>{
  const {auth}=await setup(t);
  for (const bad of [{client_id:'unknown'},{redirect_uri:'https://example.org'},{scope:'profile usage:read'},
    {code_challenge_method:'plain'},{state:''},{response_type:'token'}]) {
    const {result}=await auth(bad);
    assert.equal(result.status,400);
    assert.equal(result.headers.get('location'),null);
  }
});
test('code is single use and bound to the PKCE verifier and client', async t=>{
  const {req,auth,token,db}=await setup(t);
  const {grant,result}=await auth();
  assert.equal(result.status,303);
  assert.equal((await token({...grant,code_verifier:random()})).status,400);
  assert.equal((await token({...grant,client_id:'account',redirect_uri:'https://account.thanejoss.com/oauth/callback'})).status,400);
  const response=await token(grant);
  assert.equal(response.status,200);
  const {access_token}=await response.json();
  assert.equal((await token(grant)).status,400);
  assert.notEqual(db.prepare('SELECT hash FROM tokens').get().hash,access_token);
  const headers={authorization:'Bearer '+access_token};
  const info=await req('/oauth/userinfo',{headers});
  assert.equal(info.headers.get('Cache-Control'),'private, no-store');
  const user=await info.json();
  assert.equal(user.sub,'alice');
  assert.equal(user.passkeys,undefined);
  assert.equal((await req('/oauth/profile',{method:'POST',headers})).status,403);
  assert.equal((await req('/oauth/revoke',{method:'POST',body:new URLSearchParams({token:access_token})})).status,200);
  assert.equal((await req('/oauth/userinfo',{headers})).status,401);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM sessions').get().n,0);
});
test('expired authorization code cannot be exchanged',async t=>{
  const {auth,token,db}=await setup(t);
  const {grant}=await auth();
  db.exec('UPDATE codes SET expires=0');
  assert.equal((await token(grant)).status,400);
});
test('WebAuthn requires matching origin, verification and one-time challenge',async t=>{
  const {req,db}=await setup(t);
  const opts={method:'POST',headers:{'content-type':'application/json',origin:ISSUER},body:JSON.stringify({action:'register',name:'Alice'})};
  const denied=await req('/api/options',{...opts,headers:{...opts.headers,origin:'https://file.thanejoss.com'}});
  assert.equal(denied.status,403);
  const reply=await req('/api/options',opts);
  const {options}=await reply.json();
  assert.equal(options.rp.id,'login.thanejoss.com');
  assert.equal(options.authenticatorSelection.userVerification,'required');
  assert.equal(options.authenticatorSelection.residentKey,'required');
  const cookie=reply.headers.get('set-cookie');
  assert.match(cookie,/Secure; HttpOnly; SameSite=Lax/);
  const rejected=await req('/api/verify',{...opts,headers:{...opts.headers,cookie:cookie.split(';')[0]},body:'{}'});
  assert.equal(rejected.status,400);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM ceremonies').get().n,0);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM users').get().n,1);
});
test('cannot remove last passkey or manage keys with a stale session',async t=>{
  const {req,db,cookie}=await setup(t);
  db.exec("INSERT INTO passkeys VALUES('key','alice','Device','login.thanejoss.com','fake','fake',0,0,0)");
  const remove=()=>req('/api/remove',{method:'POST',headers:{cookie,origin:ISSUER,'content-type':'application/json'},body:JSON.stringify({id:'key'})});
  assert.equal((await remove()).status,400);
  db.exec('UPDATE sessions SET created_at=0');
  assert.equal((await remove()).status,401);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM passkeys').get().n,1);
});

test('LogicMap only uses its registered callback and receives profile access', async t=>{
  const {req,auth,token}=await setup(t);
  const client={client_id:'logicmap',redirect_uri:'https://paper.thanejoss.com/api/auth/callback'};
  for (const invalid of [
    {client_id:'logicmap'},
    {...client,redirect_uri:client.redirect_uri+'?returnTo=/'},
    {...client,scope:'profile usage:read'}
  ]) assert.equal((await auth(invalid)).result.status,400);
  const {result,grant}=await auth(client);
  assert.equal(result.status,303);
  const callback=new URL(result.headers.get('location'));
  assert.equal(callback.origin+callback.pathname,client.redirect_uri);
  const exchanged=await token(grant);
  assert.equal(exchanged.status,200);
  const {access_token}=await exchanged.json();
  const user=await (await req('/oauth/userinfo',{headers:{authorization:'Bearer '+access_token}})).json();
  assert.equal(user.client_id,'logicmap');
  assert.equal(user.scope,'profile');
  assert.equal(user.sub,'alice');
  assert.equal(user.passkeys,undefined);
});
