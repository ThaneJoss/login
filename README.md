# ThaneJoss 统一登录

[login.thanejoss.com](https://login.thanejoss.com/) 提供通行密钥注册、登录和受信任站点的 OAuth 2.0 授权码流程。登录后可进入[账户总览](https://account.thanejoss.com/login)。[安全设置](https://login.thanejoss.com/security) 支持添加和移除通行密钥。建议在第二台设备或密码管理器中再保存一把，丢失所有密钥后无法通过邮箱或密码恢复账户。

## 站点接入

授权服务元数据位于 [/.well-known/oauth-authorization-server](https://login.thanejoss.com/.well-known/oauth-authorization-server)。当前使用第一方客户端白名单。客户端注册表位于 `src/oauth.js`，页面允许跳转的来源位于 `src/client.js`。

| 客户端 | 精确回调地址 | 授权范围 |
| --- | --- | --- |
| account | https://account.thanejoss.com/oauth/callback | profile usage:read |
| logicmap | https://paper.thanejoss.com/api/auth/callback | profile |
| file-transfer | https://file.thanejoss.com/api/auth/callback | profile |

1. 客户端在服务端生成独立的随机 state 与 PKCE verifier，各使用 32 个随机字节并编码为无填充 base64url。以安全的短期 Cookie 绑定浏览器。向 `GET /oauth/authorize` 提交 response_type=code、client_id、redirect_uri、scope、state、code_challenge、code_challenge_method=S256。挑战值使用 verifier 的 SHA-256 摘要并按 base64url 编码。
2. 回调端比对 state，然后用表单编码向 `POST /oauth/token` 发送 grant_type=authorization_code、client_id、redirect_uri、code 和 code_verifier。授权码有效期 60 秒，只能成功兑换一次。
3. 客户端服务端通过 LOGIN 服务绑定请求 `GET /oauth/userinfo`，携带 Authorization Bearer 令牌。核对 client_id 和 scope 后，以 sub 识别用户。令牌是随机不透明值，最长七天，随本次统一会话到期。浏览器只通过本域 Secure、HttpOnly、SameSite=Lax 的 __Host- Cookie 保存令牌。
4. 退出时服务端向 `POST /oauth/revoke` 提交表单字段 token，撤销该统一会话及其所有客户端令牌。账户中心可用自己的令牌调用 `POST /oauth/profile` 修改昵称。

## 安全和部署

WebAuthn 依赖 @simplewebauthn/server。RP ID 固定为 login.thanejoss.com，强制设备用户验证和可发现凭据。变更密钥要求五分钟内完成认证，移除密钥将注销其他设备，最后一把不可移除。D1 存储用户、凭据公钥和会话信息。授权码和令牌只存摘要。生物识别信息及通行密钥私钥留在认证器中。

使用 Node.js 24 和 npm。首次部署先对绑定 DB 应用 `migrations/0001.sql`。日常推送 main 由 Cloudflare Workers Builds 测试、构建和发布。配置见 `cloudflare.config.ts`。手动部署须使用已有 Cloudflare 授权，按顺序运行以下命令。

```sh
npm ci
npm test
npm run build
npm run deploy -- --dry-run
npm run deploy
```

上线后检查 `GET /health`、元数据及三个客户端的真实跳转、通行密钥验证和统一退出。生产 Worker 仅接受正式 HTTPS 来源。测试使用本地隔离 SQLite 数据库。
