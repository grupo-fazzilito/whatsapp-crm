import 'server-only'
import { McpServer } from '@modelcontextprotocol/server'
import type { McpPrincipal } from './auth'
import { SERVER_INSTRUCTIONS } from './reference'
import { registerReadTools } from './tools-read'
import { registerWriteTools } from './tools-write'

/** One MCP server instance for one request of one connection. */
export function buildMcpServer(p: McpPrincipal): McpServer {
  const server = new McpServer({ name: 'whasalia', title: 'Whasalia', version: '1.0.0', websiteUrl: 'https://whasalia.com' }, { instructions: SERVER_INSTRUCTIONS, capabilities: { tools: {} } })
  registerReadTools(server, p)
  registerWriteTools(server, p)
  return server
}
