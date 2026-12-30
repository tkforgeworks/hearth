import { createMcpHandler } from "agents/mcp/server";
import type { Env } from "./env.ts";
import { authorize } from "./gate.ts";
import { buildServer } from "./server.ts";

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const gate = await authorize(request, env);
    if (!gate.ok) {
      return gate.response;
    }
    const handler = createMcpHandler(() => buildServer({ identity: gate.identity }), {
      route: "/mcp",
      allowedHostnames: [env.PUBLIC_HOSTNAME],
    });
    return handler(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;
