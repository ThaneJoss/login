import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "login",
    entrypoint: "./src/index.js",
    compatibilityDate: "2026-12-12",
    domains: ["login.thanejoss.com"],
    workersDev: false,
    observability: {
      enabled: true, redactQueryString: true,
      logs: { enabled: true, invocationLogs: false },
      traces: { enabled: true, headSamplingRate: 0.01 }
    },
    env: {
      DB: bindings.d1({ name: "thanejoss-identity", id: "42f61459-6dfb-4aee-a611-a8bd21250e20" })
    }
  }
});
