// The store's 6 MCP tools, on one McpServer named "store". Data: ./data.ts.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { customers, orders, products } from "./data.ts";

const json = (v: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(v) }] });

export const store = new McpServer({ name: "store", version: "1.0.0" });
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
