# 02 · Cloudflare Code Mode vs plain MCP

[Code Mode](https://blog.cloudflare.com/code-mode/) (`@cloudflare/codemode`) hides an MCP server's tools behind one `code` tool: the model writes JavaScript that calls them, instead of calling them one by one. This folder has one MCP server served both ways, and the scripts that ran both through Claude Code.

Question: for the same task, which one uses fewer tokens and finishes faster?

Short answer: Code Mode is much cheaper and faster when a task needs many tool calls. For a task that needs one tool call, plain MCP is slightly cheaper.

## Result

Average of 5 runs, (min–max) in brackets. Input tokens = input + cache write + cache read, summed over every request to the model.

| Task | Mode | Input tokens | Output tokens | Tool calls | Seconds | Cost USD | Correct |
|---|---|---:|---:|---:|---:|---:|---:|
| `simple` | plain MCP | **8,850** (8,850–8,850) | 69 (69–69) | 1 | 2.1 (1.8–2.2) | 0.0072 | 5/5 |
| `simple` | Code Mode | 9,477 (9,477–9,477) | 85 (85–85) | 1 | 2.1 (1.9–2.2) | 0.0076 | 5/5 |
| `multi` | plain MCP | 27,710 (27,705–27,718) | 1,129 (1,110–1,175) | 14 | 8.2 (7.8–8.7) | 0.0587 | 5/5 |
| `multi` | Code Mode | **26,358** (25,593–27,524) | **500** (405–727) | 2 | **5.1** (4.4–6.3) | **0.0382** | 5/5 |
| `large` | plain MCP | 51,270 (51,267–51,272) | 4,814 (4,659–4,930) | 62 | 27.3 (26.5–27.9) | 0.1899 | 5/5 |
| `large` | Code Mode | **21,268** (18,154–27,530) | **627** (585–682) | 2 | **6.6** (6.2–6.9) | **0.0276** | 5/5 |

Tool definitions sent to the model on every request: plain MCP, 6 tools = 1,515 characters of JSON; Code Mode, 1 tool = 2,001 characters ([`results/tool-definitions.txt`](results/tool-definitions.txt)).

## Findings

1. On `large` (60 customers), Code Mode used 59% fewer input tokens (21,268 vs 51,270) and 87% fewer output tokens (627 vs 4,814).
2. On `large`, Code Mode was 4.1× faster (6.6 vs 27.3 seconds): 62 tool calls became 2 code executions.
3. On `multi` (12 customers), the input-token saving was only 5% (26,358 vs 27,710). In all five runs, Code Mode's first code call returned every customer and product (14,004 characters) to see what the data looks like, because each tool's output type is listed as `unknown`.
4. On `simple`, Code Mode used 7% more input tokens (9,477 vs 8,850) in the same time (2.1 seconds), because the `code` tool's description is longer (2,001 vs 1,515 characters).
5. All 30 runs answered correctly (5/5 in every row), so in this test Code Mode's savings did not cost wrong answers.

## What was tested

- One fake store MCP server: 60 customers, 357 orders, 20 products and 6 tools (`list_customers`, `get_customer`, `list_orders`, `get_order`, `list_products`, `get_product`). The data is the same every run.
- **Plain MCP**: the 6 tools go to the model as they are.
- **Code Mode**: the same 6 tools wrapped by `codeMcpServer` from `@cloudflare/codemode` 0.5.6. The model sees only one tool, `code`, and writes JavaScript that calls the tools.
- Agent: Claude Code 2.1.336 in headless mode (`claude -p`), model `claude-sonnet-5-5`, no built-in tools, no settings, in an empty folder. Only the MCP server differs.
- Three tasks:
  - `simple`: the email of customer C017 (one tool call is enough).
  - `multi`: total revenue of "paid" orders in November 2026 from customers in Bandung (12 customers).
  - `large`: the same total for each of the 5 cities (60 customers).
- Each task × mode ran 5 times, alternating plain MCP and Code Mode. Answers were checked automatically against numbers computed straight from the data ([`bench/answers.ts`](bench/answers.ts)).
- Machine: MacBook with Apple M1 Pro, macOS 26.6.2, Node 24.13.1. Run date: 4 December 2026.

## How it works

```ts
// server.ts, lines 11–13
const server = mode === "codemode"
  ? await codeMcpServer({ server: store, executor: nodeVmExecutor })
  : store;
```

`store` is an ordinary MCP server with 6 tools. `codeMcpServer` wraps it: the model sees one tool, `code`, whose description lists the 6 tools as TypeScript types. The model sends an async arrow function, and the executor runs it with the tools available as `codemode.*`. On Cloudflare that executor is a Worker; here it is `node:vm` ([`codemode/node-vm-executor.ts`](codemode/node-vm-executor.ts)).

## Run it

Needs Claude Code and Node 24, which runs these `.ts` files directly with no build step ([type stripping](https://nodejs.org/docs/latest-v24.x/api/typescript.html)).

```bash
nvm use                                      # Node 24.13.1, the version the runs used
npm install
NODE=$(command -v node) ./bench/bench.sh 5   # 30 Claude Code runs -> results/raw/*.jsonl, then results/summary.md
node bench/tool-definitions.ts               # what the model is shown in each mode
node bench/answers.ts                        # the correct answers, computed without an LLM
npm run typecheck                            # tsc, type-check only
```

The exact command for each run (from [`bench/bench.sh`](bench/bench.sh)):

```bash
claude -p "<prompt>" --output-format stream-json --verbose --model sonnet \
  --mcp-config mcp-<plain|codemode>.json --strict-mcp-config --allowedTools mcp__store \
  --tools "" --setting-sources "" --disable-slash-commands --no-session-persistence
```

## Code and raw output

| Path | What it is |
|---|---|
| [`server.ts`](server.ts) | The MCP server: `node server.ts plain` or `node server.ts codemode` |
| [`store/`](store/) | `data.ts`: the store data, the same every run. `tools.ts`: the 6 MCP tools |
| [`codemode/`](codemode/) | `node-vm-executor.ts`: runs the code the model writes |
| [`bench/`](bench/) | `bench.sh` runs the tasks, `summarize.ts` builds the table, `answers.ts` holds the correct answers, `tool-definitions.ts` prints what the model sees |
| [`results/`](results/) | `raw/*.jsonl`: every request, tool call, tool result and token count of the 30 runs. `summary.md`: the table `bench/summarize.ts` builds from them. `tool-definitions.txt`, plus `env.txt` and `bench-log.txt` (tool versions, machine, run log) |

The runs on 4 December used the JavaScript version of this code (`.mjs` files, commit `6bcebd8`). This TypeScript version gives the same tool definitions as `results/tool-definitions.txt`, the same correct answers, and the same table from the raw output.

## Limits of this review

- The model's code ran in `node:vm` (the custom executor the codemode README shows), not in `DynamicWorkerExecutor` on Cloudflare Workers. Execution time on real Workers was not measured. `node:vm` is not a security sandbox either, and its 30-second timeout only stops synchronous code (a loop after an `await` is not stopped). That did not happen here: every code execution in the 30 runs finished.
- One model (`claude-sonnet-5-5`) through Claude Code. Other models, or other agents (AI SDK and others), may give different results.
- Input tokens include Claude Code's system prompt, which is the same in both modes (the first request is already about 4,400–4,700 tokens before any tool result).
- The USD cost is Claude Code's `total_cost_usd`, which the prompt cache affects: the first run of each mode costs more. Compare tokens, not the last cent.
- Home-made data with only 6 tools. Servers with dozens of tools, the case Cloudflare says gains most, were not tested.
- Code Mode's saving depends on whether the model first has to look at the data. If the tools declared an output schema, finding 3 could change; this was not tested.
- Times depend on the network and API load at the time; the min–max ranges are in the table.

## Sources

- Cloudflare Blog, "Code Mode: the better way to use MCP": https://blog.cloudflare.com/code-mode/
- Cloudflare Agents docs, Codemode: https://developers.cloudflare.com/agents/api-reference/codemode/
- `@cloudflare/codemode` README (`codeMcpServer`, the `Executor` interface, a Node VM executor example): https://github.com/cloudflare/agents/blob/main/packages/codemode/README.md
- Codemode docs in the agents repo: https://github.com/cloudflare/agents/blob/main/docs/agents/codemode.md
- The `codemode-mcp` example: https://github.com/cloudflare/agents/tree/main/examples/codemode-mcp
- Claude Code headless mode (`claude -p`, `--output-format`): https://code.claude.com/docs/en/headless
- MCP specification, tools: https://modelcontextprotocol.io/specification/2025-06-18/server/tools
