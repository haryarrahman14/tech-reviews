# 02 · Cloudflare Code Mode vs MCP biasa

Same 6-tool MCP server, served plain and through `@cloudflare/codemode`, run through Claude Code 5× per task. Results and method: [`../hasil.md`](../hasil.md). Raw output: [`results/`](results/).

TypeScript that Node 24 runs directly, no build step ([type stripping](https://nodejs.org/docs/latest-v24.x/api/typescript.html)). The runs used Node 24.13.1 ([`.nvmrc`](.nvmrc)).

```bash
nvm use
npm install
NODE=$(command -v node) ./bench/bench.sh 5   # 30 Claude Code runs -> results/raw/*.jsonl, then results/summary.md
node bench/tool-definitions.ts               # what the model is shown in each mode
node bench/answers.ts                        # correct answers, computed without an LLM
npm run typecheck                            # tsc, type-check only
```

| Path | What it is |
|---|---|
| [`server.ts`](server.ts) | The MCP server: `node server.ts plain` or `node server.ts codemode` |
| [`store/`](store/) | The fake store: `data.ts` (60 customers, 357 orders, 20 products, seeded) and `tools.ts` (the 6 MCP tools) |
| [`codemode/`](codemode/) | `node-vm-executor.ts`: runs the code the model writes for Code Mode's `code` tool |
| [`bench/`](bench/) | `bench.sh` (the runs), `summarize.ts` (the table), `answers.ts` (correct answers), `tool-definitions.ts` |
| [`results/`](results/) | What the 30 runs produced; the same files as [`../bukti/`](../bukti/) |
