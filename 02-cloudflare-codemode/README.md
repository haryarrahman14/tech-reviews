# 02 · Cloudflare Code Mode vs MCP biasa

Same 6-tool MCP server, served plain and through `@cloudflare/codemode`, run through Claude Code 5× per task. Results and method: [`../hasil.md`](../hasil.md). Raw output: [`results/`](results/).

```bash
npm install
NODE=$(command -v node) ./bench/bench.sh 5   # 30 Claude Code runs -> results/raw/*.jsonl, then results/summary.md
node bench/tool-definitions.mjs              # what the model is shown in each mode
node bench/answers.mjs                       # correct answers, computed without an LLM
```

| Path | What it is |
|---|---|
| [`server.mjs`](server.mjs) | The MCP server: `node server.mjs plain` or `node server.mjs codemode` |
| [`store/`](store/) | The fake store: `data.mjs` (60 customers, 357 orders, 20 products, seeded) and `tools.mjs` (the 6 MCP tools) |
| [`codemode/`](codemode/) | `node-vm-executor.mjs`: runs the code the model writes for Code Mode's `code` tool |
| [`bench/`](bench/) | `bench.sh` (the runs), `summarize.mjs` (the table), `answers.mjs` (correct answers), `tool-definitions.mjs` |
| [`results/`](results/) | What the 30 runs produced; the same files as [`../bukti/`](../bukti/) |
