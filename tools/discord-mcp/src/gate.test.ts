import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type JWTPayload } from "jose";
import { beforeAll, describe, expect, it } from "vitest";
import type { Env } from "./env.ts";
import { ACCESS_JWT_HEADER, authorize } from "./gate.ts";

const TEAM = "example.cloudflareaccess.com";
const AUD = "test-audience";

const env: Env = {
  PUBLIC_HOSTNAME: "discord-mcp-dev.example.com",
  ACCESS_TEAM_DOMAIN: TEAM,
  ACCESS_AUD: AUD,
  DISCORD_APPLICATION_ID: "",
  DISCORD_GUILD_ID: "",
};

let signingKey: CryptoKey;
let otherKey: CryptoKey;
let getKey: ReturnType<typeof createLocalJWKSet>;

beforeAll(async () => {
  const pair = await generateKeyPair("RS256");
  const other = await generateKeyPair("RS256");
  signingKey = pair.privateKey;
  otherKey = other.privateKey;
  const jwk = { ...(await exportJWK(pair.publicKey)), kid: "k1", alg: "RS256" };
  getKey = createLocalJWKSet({ keys: [jwk] });
});

async function token(
  claims: JWTPayload,
  opts: { key?: CryptoKey; issuer?: string; audience?: string; expiresIn?: string } = {},
): Promise<string> {
  return new SignJWT(claims)
    .setProtectedHeader({ alg: "RS256", kid: "k1" })
    .setIssuer(opts.issuer ?? `https://${TEAM}`)
    .setAudience(opts.audience ?? AUD)
    .setIssuedAt()
    .setExpirationTime(opts.expiresIn ?? "5m")
    .sign(opts.key ?? signingKey);
}

function request(jwt?: string, url = "https://discord-mcp-dev.example.com/mcp"): Request {
  const headers = new Headers();
  if (jwt) headers.set(ACCESS_JWT_HEADER, jwt);
  return new Request(url, { method: "POST", headers });
}

async function expectDenied(result: Awaited<ReturnType<typeof authorize>>): Promise<void> {
  expect(result.ok).toBe(false);
  if (!result.ok) expect(result.response.status).toBe(401);
}

describe("authorize", () => {
  it("lets through a valid Access token and returns its email", async () => {
    const result = await authorize(request(await token({ email: "a@example.com" })), env, getKey);
    expect(result).toEqual({ ok: true, identity: "a@example.com" });
  });

  it("refuses a request with no Access token", async () => {
    await expectDenied(await authorize(request(), env, getKey));
  });

  it("refuses everything when Access is not configured", async () => {
    const jwt = await token({ email: "a@example.com" });
    await expectDenied(await authorize(request(jwt), { ...env, ACCESS_AUD: "" }, getKey));
    await expectDenied(await authorize(request(jwt), { ...env, ACCESS_TEAM_DOMAIN: "" }, getKey));
  });

  it("refuses a token for another Access application", async () => {
    const jwt = await token({ email: "a@example.com" }, { audience: "other-app" });
    await expectDenied(await authorize(request(jwt), env, getKey));
  });

  it("refuses a token from another Access team", async () => {
    const jwt = await token({ email: "a@example.com" }, { issuer: "https://evil.cloudflareaccess.com" });
    await expectDenied(await authorize(request(jwt), env, getKey));
  });

  it("refuses a token signed with a different key", async () => {
    const jwt = await token({ email: "a@example.com" }, { key: otherKey });
    await expectDenied(await authorize(request(jwt), env, getKey));
  });

  it("refuses an expired token", async () => {
    const jwt = await token({ email: "a@example.com" }, { expiresIn: "-1m" });
    await expectDenied(await authorize(request(jwt), env, getKey));
  });

  it("refuses a service token with no user email", async () => {
    const jwt = await token({ common_name: "svc.access" });
    await expectDenied(await authorize(request(jwt), env, getKey));
  });

  it("allows the local-dev bypass only on loopback hostnames", async () => {
    const local = { ...env, LOCAL_DEV: "1" };
    expect(await authorize(request(undefined, "http://localhost:8787/mcp"), local, getKey)).toEqual({
      ok: true,
      identity: "local-dev",
    });
    await expectDenied(await authorize(request(), local, getKey));
  });
});
