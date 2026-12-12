(() => {
  "use strict";

  const byId = (id) => document.getElementById(id);
  const mode = document.body.dataset.mode;
  const loginOrigin = "https://login.thanejoss.com";
  const paperOrigin = "https://paper.thanejoss.com";
  const fileOrigin = "https://file.thanejoss.com";
  const accountOrigin = "https://account.thanejoss.com";
  const status = byId("status");
  const retryMessage = "验证请求已失效，请返回登录页重试。";
  let busy = false;

  class Notice extends Error {}

  function show(message = "", isError = false) {
    status.classList.toggle("error", isError);
    status.textContent = message;
  }

  function describe(error) {
    if (error instanceof Notice) return error.message;
    switch (error.name) {
      case "NotAllowedError":
      case "AbortError":
        return "验证已取消或未能完成，请重试或选择其他设备。";
      case "InvalidStateError":
        return "此设备已保存过这把通行密钥，请直接登录或选择其他设备。";
      case "NotSupportedError":
      case "SecurityError":
        return "此浏览器无法使用通行密钥，请在支持通行密钥的浏览器中打开此页面。";
      default:
        return "暂时无法完成验证，请检查网络后重试。";
    }
  }

  function setBusy(value) {
    busy = value;
    document.querySelectorAll("button, input").forEach((el) => { el.disabled = value; });
  }

  async function run(action) {
    if (busy) return;
    setBusy(true);
    show("正在处理，请稍候…");
    try {
      await action();
    } catch (error) {
      setBusy(false);
      show(describe(error), true);
      status.scrollIntoView({ block: "nearest" });
    }
  }

  // A page restored after the user navigates back should never repeat a challenge.
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) location.reload();
  });

  async function post(path, body) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch(path, {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        redirect: "error",
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok || data.error) {
        throw new Notice(typeof data.error === "string" ? data.error : "操作未完成，请重试。");
      }
      return data;
    } catch (error) {
      if (controller.signal.aborted) throw new Notice("请求超时，请重试。");
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  async function finish(path, body) {
    const { redirect } = await post(path, body);
    if (!redirect || typeof redirect !== "string") throw new Notice(retryMessage);
    const next = new URL(redirect, location.origin);
    if (![loginOrigin, fileOrigin, accountOrigin, paperOrigin].includes(next.origin) ||
        next.protocol !== "https:" || next.username || next.password) {
      throw new Notice("无法安全跳转，请返回登录页重试。");
    }
    location.replace(next.href);
  }

  function decode(input) {
    const padded = input.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(input.length / 4) * 4, "=");
    return Uint8Array.from(atob(padded), (character) => character.charCodeAt(0)).buffer;
  }

  function encode(buffer) {
    let text = "";
    for (const byte of new Uint8Array(buffer)) text += String.fromCharCode(byte);
    return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function parseOptions(options, create) {
    if (create && PublicKeyCredential.parseCreationOptionsFromJSON) {
      return PublicKeyCredential.parseCreationOptionsFromJSON(options);
    }
    if (!create && PublicKeyCredential.parseRequestOptionsFromJSON) {
      return PublicKeyCredential.parseRequestOptionsFromJSON(options);
    }
    const result = { ...options, challenge: decode(options.challenge) };
    if (create) result.user = { ...options.user, id: decode(options.user.id) };
    for (const field of ["allowCredentials", "excludeCredentials"]) {
      if (options[field]) {
        result[field] = options[field].map((item) => ({ ...item, id: decode(item.id) }));
      }
    }
    return result;
  }

  function serialize(credential) {
    if (credential.toJSON) return credential.toJSON();
    const { id, rawId, type, response, authenticatorAttachment } = credential;
    const json = { clientDataJSON: encode(response.clientDataJSON) };
    if (response.attestationObject) {
      json.attestationObject = encode(response.attestationObject);
      json.transports = response.getTransports?.() ?? [];
    } else {
      json.authenticatorData = encode(response.authenticatorData);
      json.signature = encode(response.signature);
      if (response.userHandle) json.userHandle = encode(response.userHandle);
    }
    return {
      id, type, authenticatorAttachment, response: json, rawId: encode(rawId),
      clientExtensionResults: credential.getClientExtensionResults(),
    };
  }

  async function authenticate(options, create) {
    if (!window.PublicKeyCredential || !navigator.credentials?.get || !navigator.credentials?.create) {
      throw new Notice("此浏览器不支持通行密钥，请使用新版 Safari、Chrome、Edge 或 Firefox。");
    }
    show("请按设备提示完成验证。");
    const publicKey = parseOptions(options, create);
    const credential = create
      ? await navigator.credentials.create({ publicKey })
      : await navigator.credentials.get({ publicKey });
    if (!credential) throw new Notice("未完成验证，请重试。");
    return serialize(credential);
  }

  async function start(action, name) {
    const { options } = await post("/api/options", { action, name });
    const credential = await authenticate(options, action !== "login");
    show("正在确认身份…");
    await finish("/api/verify", { credential });
  }

  function bindForm(id, action) {
    const form = byId(id);
    const input = form.querySelector("input");
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const name = input.value.trim();
      if (!name) {
        show(action === "register" ? "请输入昵称。" : "请输入密钥名称。", true);
        input.focus();
        return;
      }
      if ([...name].length > 80) {
        show("名称不能超过 80 个字符。", true);
        input.focus();
        return;
      }
      run(() => start(action, name));
    });
  }

  if (mode === "login") {
    byId("to-register").onclick = () => {
      show();
      byId("login").hidden = true;
      byId("register").hidden = false;
      byId("registration").querySelector("input").focus();
    };
    byId("to-login").onclick = () => {
      show();
      byId("register").hidden = true;
      byId("login").hidden = false;
      byId("login").querySelector("h1").focus();
    };
    byId("sign-in").onclick = () => run(() => start("login"));
    bindForm("registration", "register");
  } else if (mode === "security") {
    const toggle = byId("toggle-add");
    const form = byId("add");
    toggle.onclick = () => {
      show();
      form.hidden = !form.hidden;
      toggle.setAttribute("aria-expanded", String(!form.hidden));
      toggle.querySelector("svg").toggleAttribute("hidden", !form.hidden);
      toggle.querySelector("span").textContent = form.hidden ? "添加通行密钥" : "取消添加";
      if (!form.hidden) {
        const input = form.querySelector("input");
        input.focus();
        input.select();
      }
    };
    bindForm("add", "add");
    document.querySelectorAll(".remove").forEach((button) => {
      button.onclick = () => {
        const label = button.closest("li").querySelector("bdi").textContent;
        if (confirm("确认移除「" + label + "」？移除后这把密钥将失效，其他设备也会退出登录。")) {
          run(() => finish("/api/remove", { id: button.dataset.id }));
        }
      };
    });
    byId("logout").onclick = () => run(() => finish("/api/logout", {}));
  }
})();
