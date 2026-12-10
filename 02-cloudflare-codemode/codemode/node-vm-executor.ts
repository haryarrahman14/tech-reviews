// Runs the JavaScript the model writes for the `code` tool.
import vm from "node:vm";
import type { Executor } from "@cloudflare/codemode";

// ponytail: codemode ships DynamicWorkerExecutor for Cloudflare Workers only.
// Locally we use node:vm, the "custom executor" path its README shows. Not a security sandbox,
// and the 30 s timeout only stops synchronous code: a loop after the first `await` is not stopped.
// A real executor runs the code in a separate isolate or process and kills it on timeout.
export const nodeVmExecutor = {
  async execute(code, providersOrFns) {
    // Raw fns are the deprecated form; codemode's own executors treat them as one "codemode" provider.
    const providers = Array.isArray(providersOrFns) ? providersOrFns : [{ name: "codemode", fns: providersOrFns }];
    const logs: string[] = [];
    const ctx: Record<string, unknown> = { console: { log: (...a: unknown[]) => logs.push(a.map(String).join(" ")) } };
    for (const p of providers) ctx[p.name] = p.fns;
    try {
      const result = await vm.runInNewContext(`(${code})()`, ctx, { timeout: 30000 });
      return { result, logs };
    } catch (err) {
      return { result: undefined, error: String((err as Error)?.message ?? err), logs };
    }
  },
} satisfies Executor;
