// Prints what the model is shown in each mode: the tool list and its size.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { fileURLToPath } from "node:url";

const server = fileURLToPath(new URL("../server.mjs", import.meta.url));
for (const mode of ["plain", "codemode"]) {
  const c = new Client({ name: "probe", version: "1" });
  await c.connect(new StdioClientTransport({ command: process.execPath, args: [server, mode] }));
  const { tools } = await c.listTools();
  console.log(`== ${mode}: ${tools.length} tools, ${JSON.stringify(tools).length} chars of tool JSON`);
  console.log(JSON.stringify(tools, null, 2));
  await c.close();
}
