import { McpServer } from "@modelcontextprotocol/server";

export const SERVER_NAME = "hearth-discord-mcp";
export const SERVER_VERSION = "0.0.0";

export interface ServerContext {
  /** Who the request was authenticated as (see gate.ts). */
  identity: string;
}

/**
 * Builds the MCP server for one request. The TKFW-99 skeleton has only
 * `ping`, which proves deploy, Access sign-in and the Claude connector end
 * to end; the Discord tools arrive with TKFW-124.
 */
export function buildServer({ identity }: ServerContext): McpServer {
  const server = new McpServer({ name: SERVER_NAME, version: SERVER_VERSION });

  server.registerTool(
    "ping",
    {
      title: "Ping",
      description:
        "Check that the hearth Discord MCP is reachable and who you are signed in as. Makes no Discord calls.",
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async () => ({
      content: [
        {
          type: "text",
          text: `pong from ${SERVER_NAME} ${SERVER_VERSION}, signed in as ${identity}`,
        },
      ],
    }),
  );

  return server;
}
