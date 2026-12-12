const account = "https://account.thanejoss.com/";

const escape = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[ch]);

const icons = {
  arrow: "M6 18 18 6M7 6h11v11",
  back: "M20 12H4m7-7-7 7 7 7",
  add: "M12 5v14M5 12h14",
  exit: "M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h5M10 12h11m-5-5 5 5-5 5",
  shield: "M12 2c3 2 6 3 9 4v5q0 7-9 11-9-4-9-11V6q5-1 9-4Zm-4 10 3 3 5-6",
  finger: "M3 10a9.2 9.2 0 0 1 18 0M3 14l-.5 3M20.8 14l-.6 4M6.2 19q1-4 1-8a4.8 4.8 0 0 1 9.6 0q0 5-.9 9M10 21q1.9-6 1.9-10",
  key: "M10 10A6 6 0 1 1 14 14l-2 2h-2v3H7v2H3v-4Zm6.5-3.5h.1",
};

function icon(name, size = 18) {
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`;
}

const mark = `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="40" viewBox="0 0 36 40" aria-hidden="true">
  <path fill="#2563eb" d="M15 1.8a6 6 0 0 1 6 0l11 6.35a6 6 0 0 1 3 5.2v13.3a6 6 0 0 1-3 5.2L21 38.2a6 6 0 0 1-6 0L4 31.85a6 6 0 0 1-3-5.2v-13.3a6 6 0 0 1 3-5.2Z"/>
  <path fill="#fff" d="M8.5 12h19l-2.3 4.3H20v12.4l-4 2.2V16.3H8.5z"/>
</svg>`;

const illustration = `<svg class="art" viewBox="0 0 300 128" fill="none" aria-hidden="true">
  <defs>
    <linearGradient id="glass" x2=".7" y2="1">
      <stop stop-color="#f0f8ff"/><stop offset="1" stop-color="#c6dcff"/>
    </linearGradient>
    <linearGradient id="blue" x2=".7" y2="1">
      <stop stop-color="#5a9dff"/><stop offset=".62" stop-color="#2563eb"/><stop offset="1" stop-color="#194dc3"/>
    </linearGradient>
    <path id="crest" d="M150 8Q170 20 195 24v32q0 39-45 61-45-22-45-61V24q25-4 45-16Z"/>
  </defs>
  <g transform="rotate(-11 150 65)" stroke="#c8dcff" stroke-width="1.3">
    <ellipse cx="150" cy="66" rx="119" ry="32" stroke-dasharray="4 5"/>
    <ellipse cx="150" cy="66" rx="95" ry="23"/>
    <circle cx="56" cy="86" r="4" fill="#79a7ff" stroke="white"/>
    <circle cx="246" cy="47" r="5" fill="#d6e7ff" stroke="white"/>
  </g>
  <path d="M58 28q8 0 8-9 0 9 8 9-8 0-8 9 0-9-8-9Zm168 62q10 0 10-11 0 11 10 11-10 0-10 11 0-11-10-11Z" fill="#79a7ff"/>
  <use href="#crest" fill="#9abeff" y="3"/>
  <use href="#crest" fill="url(#glass)" stroke="#b3cfff" stroke-width="1.4"/>
  <use href="#crest" transform="translate(27 11) scale(.82)" fill="url(#blue)" stroke="white" stroke-width="2"/>
  <path d="M150 19q17 10 36 13v25q-1 31-36 49Z" fill="white" fill-opacity=".09"/>
  <path d="M145.4 63a11.4 11.4 0 1 1 9.2 0l2.4 13q.5 3-2.5 3h-9q-3 0-2.5-3Z" fill="white"/>
</svg>`;

const styles = `
  *{box-sizing:border-box}
  [hidden]{display:none!important}
  body{margin:0;min-height:100vh;min-height:100dvh;display:flex;flex-direction:column;
    color:#182230;background:radial-gradient(ellipse at 50% 36%,#eaf2ff,transparent 68%),#f6f8fb;
    font:15px/1.6 Inter,system-ui,"PingFang SC","Microsoft YaHei",sans-serif;overflow-wrap:anywhere}
  header{background:white;border-bottom:1px solid #e2e8f0}
  nav{width:min(1120px,calc(100% - 48px));min-height:76px;margin:auto;display:flex;align-items:center;justify-content:space-between;gap:8px}
  .brand{display:flex;align-items:center;gap:10px;font-size:20px;font-weight:700;letter-spacing:-.65px}
  svg{flex:none}
  a,button{display:inline-flex;align-items:center;justify-content:center;gap:7px;color:#1d55cf;text-decoration:none;min-height:42px;cursor:pointer;font:inherit;font-weight:550}
  a:hover,button:hover:enabled{color:#143e9c}
  button{background:transparent;border:0;padding:0}
  button:disabled{cursor:default}
  nav a,nav button{font-size:14px;color:#44546d}
  :focus-visible{outline:3px solid #2563eb;outline-offset:4px}
  main{margin:auto;width:min(100%,504px);padding:40px 20px;display:flex;flex-direction:column;align-items:center;text-align:center}
  article{padding:32px 40px 22px;width:100%;background:#fff;border-radius:24px;border:1px solid #e1e7ef;box-shadow:0 18px 48px -20px #183f7b21,0 2px 5px #172a4705}
  .art{display:block;width:min(100%,284px);margin:auto}
  h1,h2,p,ul{margin:0}
  h1{font-size:clamp(24px,4.5vw,29px);line-height:1.35;letter-spacing:-.7px;margin:18px auto 9px;font-weight:680}
  h2{font-size:18px}
  p,.meta,.help{color:#526075}
  strong{font-weight:600;color:#344054}
  .actions,form{margin-top:28px;display:grid;gap:12px}
  .btn{border:1px solid #d1dbea;background:white;border-radius:12px;color:#344054;min-height:50px;padding:10px 14px;gap:9px;font-weight:600;
    transition:background .15s ease,border-color .15s ease}
  .btn:hover:enabled{background:#f5f9ff;border-color:#a4c2fb}
  .primary{background:#2563eb;color:#fff;border-color:#2563eb;box-shadow:0 2px 3px #153b9521}
  .primary:hover:enabled{background:#1d4ed8;color:white;border-color:#1d4ed8}
  .btn:disabled{opacity:.66}
  .switch{border-top:1px solid #e7ebf1;margin-top:26px;padding-top:15px;font-size:14px}
  .switch button{margin-left:6px}
  .help{display:flex;align-items:center;gap:7px;margin:22px 0 0;font-size:13px;text-align:left}
  label{text-align:left;font-size:14px;font-weight:600}
  input{font:inherit;font-weight:400;display:block;width:100%;color:#182230;padding:11px 14px;border:1px solid #b9c5d6;border-radius:10px;
    margin-top:6px;min-height:48px;font-size:16px}
  input:focus{border-color:#2563eb;outline:3px solid #dbeafe;outline-offset:0}
  #status:not(:empty),noscript{display:block;margin:18px 0 0;padding:11px 13px;background:#f0f5ff;color:#1e49a8;
    border-radius:10px;font-size:14px}
  #status.error:not(:empty),noscript{color:#a22131;background:#fff2f2}
  .security{width:min(100%,650px);text-align:left}
  .security article{padding:34px 36px}
  .security h1{margin-top:0}
  .security .top{margin:26px 0 12px;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
  ul{list-style:none;padding:0;border-top:1px solid #e2e8f0}
  li{display:flex;align-items:center;gap:12px;padding:16px 0;border-bottom:1px solid #e2e8f0}
  .key{display:grid;place-items:center;flex:none;width:40px;height:40px;background:#eff4ff;color:#2563eb;border-radius:12px}
  .meta{font-size:13px;margin-top:3px}
  .remove{flex:none;margin-left:auto;color:#b42332;font-size:14px;min-width:44px}
  .remove:hover:enabled{color:#811623}
  .security .hint{font-size:14px;margin-top:15px}
  .security form{margin-top:14px;padding:16px;background:#f6f8fb;border-radius:12px}
  .security .help{align-self:flex-start}
  .security .btn{min-height:42px;padding:8px 14px;font-size:14px}
  @media(max-width:540px){
    nav{width:calc(100% - 32px);min-height:64px}
    .brand{font-size:18px;gap:8px}.brand svg{width:30px}
    main{padding:24px 14px}
    article,.security article{padding:24px 20px 15px;border-radius:19px}
    .security article{padding-bottom:24px}
    .art{max-width:240px}
    .btn{padding:10px}
    .security .btn{padding:8px 10px}
    li{gap:9px}.key{width:34px;height:34px}
    .help{font-size:12px}
  }
  @media(prefers-reduced-motion:reduce){*{transition:none!important}}
`;

function login(client) {
  return `
    <section id="login">
      <h1 tabindex="-1">登录 ThaneJoss</h1>
      <p>${client ? `登录后将前往 <strong>${escape(client)}</strong>` : "使用设备上的通行密钥验证身份"}</p>
      <div class="actions">
        <button class="btn primary" id="sign-in">${icon("finger", 22)}使用通行密钥登录</button>
      </div>
      <p class="switch">还没有账户？<button id="to-register">创建账户</button></p>
    </section>
    <section id="register" hidden>
      <h1>创建 ThaneJoss 账户</h1>
      <p>${client ? `注册后将前往 <strong>${escape(client)}</strong>` : "使用通行密钥注册，无需设置密码。"}</p>
      <form id="registration" method="post">
        <label>昵称<input name="nickname" placeholder="你的昵称" autocomplete="nickname" dir="auto" maxlength="160" required></label>
        <button class="btn primary">${icon("finger", 22)}创建通行密钥并登录</button>
      </form>
      <p class="switch">已有账户？<button id="to-login">返回登录</button></p>
    </section>`;
}

function security(name, keys) {
  return `
    <h1>管理通行密钥</h1>
    <p>当前账户 · <strong><bdi>${escape(name)}</bdi></strong></p>
    <div class="top">
      <h2>通行密钥 (${keys.length})</h2>
      <button class="btn primary" id="toggle-add" aria-expanded="false" aria-controls="add">${icon("add")}<span>添加通行密钥</span></button>
    </div>
    <ul>
      ${keys.map((key, index) => {
        const label = escape(key.name || `通行密钥 ${index + 1}`);
        const date = key.created_at?.slice(0, 10);
        return `<li>
          <span class="key">${icon("key", 22)}</span>
          <div>
            <strong><bdi>${label}</bdi></strong>
            <div class="meta">${key.backed_up ? "已备份" : "未备份"}${date ? ` · ${escape(date)}` : ""}</div>
          </div>
          ${keys.length > 1 ? `<button class="remove" data-id="${escape(key.id)}" aria-label="移除密钥 ${label}">移除</button>` : ""}
        </li>`;
      }).join("")}
    </ul>
    <form id="add" method="post" hidden>
      <label>密钥名称<input name="nickname" value="通行密钥 ${keys.length + 1}" autocomplete="off" dir="auto" maxlength="160" required></label>
      <button class="btn primary">${icon("finger", 20)}确认添加</button>
    </form>
    <p class="hint">请至少保留一把通行密钥。建议在另一台设备上再添加一把，避免设备丢失后无法登录。</p>`;
}

export function page({ mode = "login", client, name, keys = [], error }) {
  const manage = mode === "security";
  const title = manage ? "管理通行密钥" : "登录";
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="robots" content="noindex,nofollow">
  <meta name="referrer" content="no-referrer">
  <title>${title} · ThaneJoss</title>
  <link rel="icon" href="data:image/svg+xml,${encodeURIComponent(mark)}">
  <style>${styles}</style>
  <script defer src="/client.js" data-cfasync="false"></script>
</head>
<body data-mode="${manage ? "security" : "login"}">
  <header>
    <nav aria-label="账户">
      <div class="brand">${mark}ThaneJoss</div>
      ${manage ? `<button id="logout">${icon("exit", 17)}退出登录</button>` : `<a href="${account}">账户中心${icon("arrow", 16)}</a>`}
    </nav>
  </header>
  <main class="${manage ? "security" : ""}">
    <article>
      ${manage ? security(name, keys) : illustration + login(client)}
      <p id="status" role="status" aria-live="polite" aria-atomic="true" class="error">${escape(error)}</p>
      <noscript>请启用 JavaScript 以使用通行密钥。</noscript>
    </article>
    ${manage ? `<a class="help" href="${account}login">${icon("back")}返回账户中心</a>` : `<p class="help">${icon("shield", 16)}指纹和面容信息只在你的设备上验证。</p>`}
  </main>
</body>
</html>`;
}
