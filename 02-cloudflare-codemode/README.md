# 02 · Cloudflare Code Mode vs plain MCP

[Code Mode](https://blog.cloudflare.com/code-mode/) (`@cloudflare/codemode`) hides an MCP server's tools behind one `code` tool: the model writes JavaScript that calls them, instead of calling them one by one. This folder has one MCP server served both ways, and the scripts that ran both through Claude Code.

## Result

Average of 5 runs per row, Claude Code with `claude-sonnet-5-5`. Input tokens include cache reads and writes, summed over every request.

| Task | Mode | Input tokens | Output tokens | Tool calls | Seconds | Correct |
|---|---|---:|---:|---:|---:|---:|
| `simple`: one customer's email | plain MCP | **8,850** | 69 | 1 | 2.1 | 5/5 |
| | Code Mode | 9,477 | 85 | 1 | 2.1 | 5/5 |
| `multi`: November revenue, 12 customers in one city | plain MCP | 27,710 | 1,129 | 14 | 8.2 | 5/5 |
| | Code Mode | **26,358** | **500** | 2 | **5.1** | 5/5 |
| `large`: November revenue, all 60 customers | plain MCP | 51,270 | 4,814 | 62 | 27.3 | 5/5 |
| | Code Mode | **21,268** | **627** | 2 | **6.6** | 5/5 |

Code Mode pays off when a task needs many tool calls: on `large` it used 59% fewer input tokens and finished 4.1× faster. On `simple` it used 7% more, because the one `code` tool has a longer description (2,001 characters of tool JSON against 1,515 for the 6 plain tools). Full method, min–max ranges and findings (Indonesian): [`../hasil.md`](../hasil.md). Raw output: [`../bukti/`](../bukti/).

## How it works

```ts
// server.ts, lines 11–13
const server = mode === "codemode"
  ? await codeMcpServer({ server: store, executor: nodeVmExecutor })
  : store;
```

`store` is an ordinary MCP server with 6 tools. `codeMcpServer` wraps it: the model sees one tool, `code`, whose description lists the 6 tools as TypeScript types. The model sends an async arrow function, and the executor runs it with the tools available as `codemode.*`. On Cloudflare that executor is a Worker; here it is `node:vm` ([`codemode/node-vm-executor.ts`](codemode/node-vm-executor.ts)).

## Run it

Needs Node 24, which runs these `.ts` files directly with no build step ([type stripping](https://nodejs.org/docs/latest-v24.x/api/typescript.html)), and Claude Code.

```bash
nvm use                                      # Node 24.13.1, the version the runs used
npm install
NODE=$(command -v node) ./bench/bench.sh 5   # 30 Claude Code runs -> ../bukti/raw/*.jsonl, then ../bukti/summary.md
node bench/tool-definitions.ts               # what the model is shown in each mode
node bench/answers.ts                        # the correct answers, computed without an LLM
npm run typecheck                            # tsc, type-check only
```

## Code

| Path | What it is |
|---|---|
| [`server.ts`](server.ts) | The MCP server: `node server.ts plain` or `node server.ts codemode` |
| [`store/`](store/) | `data.ts`: 60 customers, 357 orders, 20 products, the same every run. `tools.ts`: the 6 MCP tools |
| [`codemode/`](codemode/) | `node-vm-executor.ts`: runs the code the model writes |
| [`bench/`](bench/) | `bench.sh` runs the tasks, `summarize.ts` builds the table, `answers.ts` holds the correct answers, `tool-definitions.ts` prints what the model sees |

## Limits of this review

- One machine (Apple M1 Pro, macOS 26.6.2, Node 24.13.1), one model, one agent (Claude Code 2.1.336), 5 runs per row.
- The code ran in `node:vm`, not in Cloudflare Workers. `node:vm` is not a security sandbox, and its timeout only stops synchronous code.
- 6 tools only. Servers with dozens of tools, the case Cloudflare says gains most, were not tested.
