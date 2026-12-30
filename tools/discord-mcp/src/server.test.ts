import { Client } from "@modelcontextprotocol/client";
import { InMemoryTransport } from "@modelcontextprotocol/server";
import { afterEach, describe, expect, it } from "vitest";
import { buildServer } from "./server.ts";

let client: Client | undefined;

async function connect(identity: string): Promise<Client> {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await buildServer({ identity }).connect(serverSide);
  client = new Client({ name: "test", version: "0.0.0" });
  await client.connect(clientSide);
  return client;
}

afterEach(async () => {
  await client?.close();
  client = undefined;
});

describe("buildServer", () => {
  it("lists only ping, marked read-only", async () => {
    const { tools } = await (await connect("a@example.com")).listTools();
    expect(tools.map((t) => t.name)).toEqual(["ping"]);
    expect(tools[0]?.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false });
  });

  it("ping answers with the signed-in identity", async () => {
    const result = await (await connect("a@example.com")).callTool({ name: "ping", arguments: {} });
    expect(result.content).toEqual([
      { type: "text", text: "pong from hearth-discord-mcp 0.0.0, signed in as a@example.com" },
    ]);
  });
});
