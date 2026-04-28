# MCP Servers — Core Concepts

## What is MCP?

**Model Context Protocol (MCP)** is an open standard (by Anthropic) that defines how AI agents communicate with external tools and data sources. Think of it as USB-C for AI — a single standard connector so any agent can plug into any tool.

Without MCP, every AI integration is bespoke:
- ChatGPT plugins used one format
- LangChain tools used another
- Claude's tool use used another

MCP standardizes this. An agent that speaks MCP can use any MCP server — payments, databases, email, file systems, whatever.

---

## The Three Primitives

MCP servers expose three things:

| Primitive | What it is | Example |
|---|---|---|
| **Tools** | Functions the agent can call | `send_payment`, `get_balance` |
| **Resources** | Data the agent can read | A file, a database record |
| **Prompts** | Reusable prompt templates | "Summarize this transaction history" |

For AgentKit Africa, **tools** are the main primitive. The agent calls your tools like functions.

---

## How the Protocol Works

MCP uses a **client–server** architecture over a transport layer (stdio or HTTP/SSE):

```
[Agent / LLM]          [MCP Client]          [MCP Server]
      |                     |                      |
      | wants to pay        |                      |
      |-------------------->|                      |
      |                     | tools/list request   |
      |                     |--------------------->|
      |                     |   [{send_payment,    |
      |                     |    get_balance, ...}]|
      |                     |<---------------------|
      | "call send_payment" |                      |
      |-------------------->|                      |
      |                     | tools/call request   |
      |                     |--------------------->|
      |                     |      result          |
      |                     |<---------------------|
      |      result         |                      |
      |<--------------------|                      |
```

1. Agent asks: "what tools do you have?" → server returns tool list with schemas
2. Agent decides which tool to call and with what arguments
3. Client sends the call to the server
4. Server executes, returns result
5. Agent uses result to continue reasoning

---

## Tool Definition Anatomy

Each tool has three parts:

```typescript
{
  name: "send_payment",           // unique identifier
  description: "Send USDC to a Stellar address. Use this when the agent needs to transfer stablecoins.",
  inputSchema: {                  // JSON Schema for arguments
    type: "object",
    properties: {
      destination: {
        type: "string",
        description: "Recipient Stellar public key (starts with G)"
      },
      amount: {
        type: "string",
        description: "Amount of USDC to send, e.g. '10.00'"
      },
      idempotency_key: {
        type: "string",
        description: "Unique key to safely retry this payment"
      }
    },
    required: ["destination", "amount", "idempotency_key"]
  }
}
```

**The description is critical** — the LLM reads it to decide when and how to use the tool. Write it for the model, not for humans.

---

## Building an MCP Server (TypeScript SDK)

Install:
```bash
npm install @modelcontextprotocol/sdk
```

**Important:** Use `console.error()` for logging in stdio servers — `console.log()` writes to stdout and corrupts the JSON-RPC stream.

```typescript
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js"
import { z } from "zod"

const server = new McpServer({
  name: "agentkit-africa",
  version: "1.0.0",
})

// Register a tool
server.tool(
  "send_usdc",
  "Send USDC to a Stellar address",
  {
    destination: z.string().describe("Recipient Stellar public key"),
    amount: z.string().describe("Amount in USDC, e.g. '10.00'"),
    idempotency_key: z.string().describe("Unique key for safe retries"),
  },
  async ({ destination, amount, idempotency_key }) => {
    const result = await sendUsdc({ destination, amount, idempotency_key })

    return {
      content: [{
        type: "text",
        text: JSON.stringify(result),
      }]
    }
  }
)

// Start the server
const transport = new StdioServerTransport()
await server.connect(transport)
console.error("MCP server running") // stderr only!
```

---

## Transports — How the Agent Connects

MCP supports two transports:

**stdio** (local):
- Agent spawns the MCP server as a child process
- Communication over stdin/stdout
- Used for local tools (Claude Desktop, Claude Code)
- This is what AgentKit Africa uses for now (`npm run mcp`)

**HTTP + SSE** (remote):
- Server runs as an HTTP service
- Agent connects over the network
- Used for production deployments

```json
// Claude Desktop config (stdio) — ~/Library/Application Support/Claude/claude_desktop_config.json
{
  "mcpServers": {
    "agentkit-africa": {
      "command": "npm",
      "args": ["run", "mcp"],
      "cwd": "/path/to/agentkit-africa",
      "env": { "AGENTKIT_API_KEY": "ak_test_..." }
    }
  }
}
```

---

## Tool Results

Every tool call returns a `content` array. Each item has a type:

```typescript
// Text result (most common)
{ type: "text", text: "Payment sent. TX hash: abc123" }

// Structured data (return JSON as text)
{ type: "text", text: JSON.stringify({ status: "success", txHash: "abc123" }) }

// Error
{ isError: true, content: [{ type: "text", text: "Insufficient balance" }] }
```

Always return structured JSON as text for financial operations — the agent can parse it reliably.

---

## Authentication in MCP

MCP itself doesn't define auth — that's up to your server. For AgentKit Africa, the MCP server validates an API key once at startup (via `AGENTKIT_API_KEY` env var) and then acts as a trusted client for all tool calls:

```typescript
const identity = await validateApiKey(process.env.AGENTKIT_API_KEY)
if (!identity) throw new Error('Invalid AGENTKIT_API_KEY')
const { agentId } = identity
// all tool calls use this agentId
```

This means the agent that runs the MCP server needs a valid API key registered in AgentKit. Get one via `POST /auth/register`.

---

## What the Agent Experience Looks Like

When Claude Code connects to your MCP server:

```
User: "Send 10 USDC to GABC...XYZ for the contractor invoice"

Claude thinks:
  - I have a send_payment tool available
  - destination = GABC...XYZ
  - amount = "10.00"
  - idempotency_key = "invoice-2026-04-28-001"
  - Calling send_payment...

Tool returns: { status: "success", txHash: "...", settledAt: "..." }

Claude: "Done. Sent 10 USDC to GABC...XYZ. Transaction hash: ..."
```

Zero human UI. Zero OAuth. One tool call.

---

## Resources

- [MCP Build a Server — modelcontextprotocol.io](https://modelcontextprotocol.io/docs/develop/build-server)
- [MCP TypeScript SDK — GitHub](https://github.com/modelcontextprotocol/typescript-sdk)
- [@modelcontextprotocol/sdk — npm](https://www.npmjs.com/package/@modelcontextprotocol/sdk)

---

## Key Terms Cheatsheet

| Term | Meaning |
|---|---|
| MCP | Model Context Protocol — standard for agent ↔ tool communication |
| Tool | A function the agent can call (like a REST endpoint, but for agents) |
| Resource | Data the agent can read (files, DB records) |
| Transport | How the client and server connect (stdio or HTTP/SSE) |
| inputSchema | JSON Schema defining what arguments a tool accepts |
| Tool call | When the agent invokes a tool with specific arguments |
| Tool result | The response the server returns to the agent |
