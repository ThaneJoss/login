import {
  generateRegistrationOptions, generateAuthenticationOptions,
  verifyRegistrationResponse, verifyAuthenticationResponse
} from '@simplewebauthn/server';
import {
  RP, TTL, enc, base64, b64url, digest, random, validName,
  fail, now, freshSession, throttle
} from './common.js';
import { pending, issue } from './oauth.js';

const expired = '本次验证已过期，请重新登录。';
const denied = '未能验证通行密钥，请重试。';
const algorithms = [-7,-257,-8];

export async function options(c, {action, name}) {
  await throttle(c,'webauthn',30);
  let userId = null, label = null, sessionHash = null, options;
  if (action === 'register' || action === 'add') {
    const adding = action === 'add';
    const s = adding ? await freshSession(c) : null;
    userId = s ? s.user_id : crypto.randomUUID();
    sessionHash = s?.hash ?? null;
    label = validName(name);
    const keys = adding ? (await c.sql('SELECT credential_id FROM passkeys WHERE user_id=? AND rp_id=?',userId,RP).all()).results : [];
    if (keys.length >= 20) fail('此账户已达到通行密钥数量上限。');
    options = await generateRegistrationOptions({
      rpName:'ThaneJoss', rpID:RP, userName:s?.name ?? label, userID:enc.encode(userId),
      userDisplayName:s?.name ?? label, supportedAlgorithmIDs:algorithms,
      authenticatorSelection:{residentKey:'required',userVerification:'required'},
      excludeCredentials:keys.map(row=>({id:row.credential_id})), attestationType:'none'
    });
  } else if (action === 'login') {
    options = await generateAuthenticationOptions({
      rpID:RP, userVerification:'required'
    });
  } else fail('无法识别的操作。');
  const key = random();
  await c.sql('INSERT INTO ceremonies VALUES (?,?,?,?,?,?,?,?)',
    await digest(key),action,options.challenge,userId,label,sessionHash,await c.key('flow'),now()+300).run();
  c.set('ceremony',key,300);
  return Response.json({options});
}

async function register(c, row, response, expected) {
  const newUser = row.action === 'register';
  if (!newUser) {
    const s = await freshSession(c);
    if (s.hash !== row.session_hash || s.user_id !== row.user_id) fail(expired,401);
  }
  const result = await verifyRegistrationResponse({
    ...expected, response, supportedAlgorithmIDs:algorithms
  }).catch(()=>null);
  if (!result?.verified) fail(denied);
  const {credential,credentialBackedUp} = result.registrationInfo;
  if (credential.id !== response.id) fail(denied);
  const batch = [];
  if (newUser) batch.push(c.sql('INSERT INTO users VALUES(?,?,?)',row.user_id,row.name,now()));
  batch.push(c.sql('INSERT INTO passkeys VALUES(?,?,?,?,?,?,?,?,?)',
    crypto.randomUUID(),row.user_id,newUser?'通行密钥 1':row.name,RP,
    credential.id,base64(credential.publicKey),credential.counter,Number(credentialBackedUp),now()));
  // Registration and its first credential commit together.
  await c.db.batch(batch);
  return row.user_id;
}

async function authenticate(c, response, expected) {
  const key = await c.sql('SELECT * FROM passkeys WHERE credential_id=? AND rp_id=?', response.id,expected.expectedRPID).first();
  if (!key) fail(denied,401);
  if (response.response?.userHandle !== b64url(enc.encode(key.user_id))) fail(denied,401);
  const result = await verifyAuthenticationResponse({
    ...expected, response, credential:{
      id:key.credential_id, counter:key.counter,
      publicKey:Uint8Array.from(atob(key.public_key),ch=>ch.charCodeAt(0))
    }
  }).catch(()=>null);
  if (!result?.verified) fail(denied,401);
  const {newCounter,credentialBackedUp} = result.authenticationInfo;
  const updated = await c.sql('UPDATE passkeys SET counter=?, backed_up=? WHERE id=? AND counter=? RETURNING user_id',
    newCounter,Number(credentialBackedUp),key.id,key.counter).first();
  if (!updated) fail(expired,401);
  return updated.user_id;
}

export async function verify(c, {credential}) {
  const hash = await c.key('ceremony');
  c.set('ceremony');
  const row = hash && await c.sql('DELETE FROM ceremonies WHERE hash=? AND expires>? RETURNING *',hash,now()).first();
  if (!row || row.flow_hash !== await c.key('flow')) fail(expired,401);
  if (credential?.type !== 'public-key' || typeof credential.id !== 'string' ||
      credential.id.length > 2048 || credential.id !== credential.rawId) fail(denied);
  const expected = {expectedChallenge:row.challenge,expectedRPID:RP,expectedOrigin:'https://'+RP,requireUserVerification:true};
  const id = row.action === 'add' || row.action === 'register'
    ? await register(c,row,credential,expected)
    : await authenticate(c,credential,expected);
  if (row.action === 'add') return Response.json({redirect:'/security'});
  const sso = random();
  const sessionHash = await digest(sso);
  const old = await c.key('sso');
  const writes = [c.sql('INSERT INTO sessions VALUES(?,?,?,?)',sessionHash,id,now(),now()+TTL)];
  if (old) writes.push(c.sql('DELETE FROM sessions WHERE hash=?',old));
  await c.db.batch(writes);
  c.set('sso',sso,TTL);
  const flow = await pending(c,row.flow_hash);
  return Response.json({redirect:await issue(c,sessionHash,flow)});
}

export async function remove(c, {id}) {
  const s = await freshSession(c);
  if (!id || typeof id !== 'string') fail('请选择要移除的通行密钥。');
  const deleted = await c.sql(
    'DELETE FROM passkeys WHERE id=? AND user_id=? AND (SELECT count(*) FROM passkeys WHERE user_id=?)>1 RETURNING id',
    id,s.user_id,s.user_id
  ).first();
  if (!deleted) fail('无法移除这把密钥。账户至少需要一把通行密钥。');
  await c.sql('DELETE FROM sessions WHERE user_id=? AND hash<>?',s.user_id,s.hash).run();
  return Response.json({redirect:'/security'});
}
