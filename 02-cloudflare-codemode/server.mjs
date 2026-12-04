// One MCP server (stdio), two ways to serve it:
//   node server.mjs plain     -> the 6 store tools, as normal MCP
//   node server.mjs codemode  -> the same 6 tools behind one `code` tool (@cloudflare/codemode)
import vm from "node:vm";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { codeMcpServer } from "@cloudflare/codemode/mcp";
import { z } from "zod";
import { customers, orders, products } from "./data.mjs";

const json = (v) => ({ content: [{ type: "text", text: JSON.stringify(v) }] });

const store = new McpServer({ name: "store", version: "1.0.0" });
store.registerTool("list_customers", {
  description: "List all customers with id, name, email, city and signup date.",
  inputSchema: {},
}, async () => json(customers));
store.registerTool("get_customer", {
  description: "Get one customer by id.",
  inputSchema: { id: z.string() },
}, async ({ id }) => json(customers.find((c) => c.id === id) ?? null));
store.registerTool("list_orders", {
  description: "List all orders of one customer, with status, date and line items.",
  inputSchema: { customer_id: z.string() },
}, async ({ customer_id }) => json(orders.filter((o) => o.customer_id === customer_id)));
store.registerTool("get_order", {
  description: "Get one order by id.",
  inputSchema: { id: z.string() },
}, async ({ id }) => json(orders.find((o) => o.id === id) ?? null));
store.registerTool("list_products", {
  description: "List all products with id, name, category and price in IDR.",
  inputSchema: {},
}, async () => json(products));
store.registerTool("get_product", {
  description: "Get one product by id.",
  inputSchema: { id: z.string() },
}, async ({ id }) => json(products.find((p) => p.id === id) ?? null));

// ponytail: codemode ships DynamicWorkerExecutor for Cloudflare Workers only.
// Locally we use node:vm, the "custom executor" path its README shows. Not a security sandbox.
const nodeVmExecutor = {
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

const mode = process.argv[2];
const server = mode === "codemode"
  ? await codeMcpServer({ server: store, executor: nodeVmExecutor })
  : store;
await server.connect(new StdioServerTransport());
