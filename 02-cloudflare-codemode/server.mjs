// One MCP server (stdio), two ways to serve it:
//   node server.mjs plain     -> the 6 store tools, as normal MCP
//   node server.mjs codemode  -> the same 6 tools behind one `code` tool (@cloudflare/codemode)
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { codeMcpServer } from "@cloudflare/codemode/mcp";
import { store } from "./store/tools.mjs";
import { nodeVmExecutor } from "./codemode/node-vm-executor.mjs";

const mode = process.argv[2];
const server = mode === "codemode"
  ? await codeMcpServer({ server: store, executor: nodeVmExecutor })
  : store;
await server.connect(new StdioServerTransport());
