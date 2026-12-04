# 02 · Cloudflare Code Mode vs MCP biasa

Same 6-tool MCP server, served plain and through `@cloudflare/codemode`, run through Claude Code 5× per task. Results and method: [`../hasil.md`](../hasil.md). Raw output: [`results/`](results/).

```bash
npm install
NODE=$(command -v node) ./bench.sh 5
```
