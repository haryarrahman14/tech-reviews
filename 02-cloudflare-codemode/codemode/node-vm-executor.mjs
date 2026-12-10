// Runs the JavaScript the model writes for the `code` tool.
import vm from "node:vm";

// ponytail: codemode ships DynamicWorkerExecutor for Cloudflare Workers only.
// Locally we use node:vm, the "custom executor" path its README shows. Not a security sandbox.
export const nodeVmExecutor = {
  async execute(code, providers) {
    const logs = [];
    const ctx = { console: { log: (...a) => logs.push(a.map(String).join(" ")) } };
    for (const p of providers) ctx[p.name] = p.fns;
    try {
      const result = await vm.runInNewContext(`(${code})()`, ctx, { timeout: 30000 });
      return { result, logs };
    } catch (err) {
      return { result: undefined, error: String(err?.message ?? err), logs };
    }
  },
};
