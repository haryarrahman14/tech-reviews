// One MCP server (stdio), two ways to serve it:
//   node server.ts plain     -> the 6 store tools, as normal MCP
//   node server.ts codemode  -> the same 6 tools behind one `code` tool (@cloudflare/codemode)
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { codeMcpServer } from "@cloudflare/codemode/mcp";
import { store } from "./store/tools.ts";
import { nodeVmExecutor } from "./codemode/node-vm-executor.ts";

const mode = process.argv[2];
if (mode !== "plain" && mode !== "codemode") throw new Error("Usage: node server.ts plain|codemode");
const server = mode === "codemode"
  ? await codeMcpServer({ server: store, executor: nodeVmExecutor })
  : store;
await server.connect(new StdioServerTransport());
