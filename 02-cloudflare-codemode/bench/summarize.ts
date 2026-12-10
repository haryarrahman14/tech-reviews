// Reads bukti/raw/*.jsonl (Claude Code --output-format stream-json), prints one row per task × mode
// and writes the table to bukti/summary.md. bukti/ is at the repo root, beside hasil.md.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { answers } from "./answers.ts";

const bukti = new URL("../../bukti/", import.meta.url);

type Run = { input: number; output: number; requests: number; toolCalls: number; seconds: number; cost: number; correct: boolean };
const rows: Record<string, Run[]> = {};
for (const f of readdirSync(new URL("raw/", bukti)).filter((f) => f.endsWith(".jsonl"))) {
  const [task, mode] = f.split("-");
  const events = readFileSync(new URL(`raw/${f}`, bukti), "utf8").trim().split("\n").map((l) => JSON.parse(l));
  const init = events.find((e) => e.type === "system" && e.subtype === "init");
  if (init?.mcp_servers?.[0]?.status !== "connected") throw new Error(`${f}: MCP server not connected`);
  const d = events.findLast((e) => e.type === "result");
  const u = d.usage;
  (rows[`${task} ${mode}`] ??= []).push({
    input: u.input_tokens + u.cache_creation_input_tokens + u.cache_read_input_tokens,
    output: u.output_tokens,
    requests: new Set(events.filter((e) => e.type === "assistant").map((e) => e.message.id)).size,
    toolCalls: events.filter((e) => e.type === "assistant").flatMap((e) => e.message.content).filter((c) => c.type === "tool_use").length,
    seconds: d.duration_ms / 1000,
    cost: d.total_cost_usd,
    correct: answers[task].every((a) => String(d.result).replace(/[.,](?=\d{3})/g, "").includes(a)),
  });
}

const stat = (xs: number[], digits = 0) => {
  const avg = xs.reduce((a, b) => a + b, 0) / xs.length;
  const f = (n: number) => n.toFixed(digits);
  return `${f(avg)} (${f(Math.min(...xs))}–${f(Math.max(...xs))})`;
};
const lines = [
  "| Task | Mode | Runs | Input tokens | Output tokens | Model requests | Tool calls | Seconds | Cost USD | Correct |",
  "|---|---|---|---|---|---|---|---|---|---|",
];
for (const [key, rs] of Object.entries(rows).sort()) {
  const [task, mode] = key.split(" ");
  const col = (k: Exclude<keyof Run, "correct">, d?: number) => stat(rs.map((r) => r[k]), d);
  lines.push(`| ${task} | ${mode} | ${rs.length} | ${col("input")} | ${col("output")} | ${col("requests")} | ${col("toolCalls")} | ${col("seconds", 1)} | ${col("cost", 4)} | ${rs.filter((r) => r.correct).length}/${rs.length} |`);
}
const table = lines.join("\n");
console.log(table);
writeFileSync(new URL("summary.md", bukti), `Average (min–max). Input = input + cache write + cache read tokens.\n\n${table}\n`);
