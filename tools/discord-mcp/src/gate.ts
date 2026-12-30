import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";
import type { Env } from "./env.ts";

/** Who a request was authenticated as, or the response refusing it. */
export type GateResult =
  | { ok: true; identity: string }
  | { ok: false; response: Response };

/** The header Cloudflare Access adds to every request it lets through. */
export const ACCESS_JWT_HEADER = "Cf-Access-Jwt-Assertion";

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

const jwksByTeam = new Map<string, JWTVerifyGetKey>();

function teamKeys(teamDomain: string): JWTVerifyGetKey {
  let keys = jwksByTeam.get(teamDomain);
  if (!keys) {
    keys = createRemoteJWKSet(new URL(`https://${teamDomain}/cdn-cgi/access/certs`));
    jwksByTeam.set(teamDomain, keys);
  }
  return keys;
}

function deny(reason: string): GateResult {
  return {
    ok: false,
    response: Response.json({ error: "unauthorized", reason }, { status: 401 }),
  };
}

/**
 * Lets a request through only if Cloudflare Access signed it for this
 * application. Fails closed: with no Access team or audience configured,
 * every request is refused. Access policy decides who may sign in; this
 * check makes sure a request did come through that policy.
 *
 * `getKey` replaces the team's published keys, for tests.
 */
export async function authorize(
  request: Request,
  env: Env,
  getKey?: JWTVerifyGetKey,
): Promise<GateResult> {
  const url = new URL(request.url);
  if (env.LOCAL_DEV === "1" && LOOPBACK_HOSTS.has(url.hostname)) {
    return { ok: true, identity: "local-dev" };
  }

  const teamDomain = env.ACCESS_TEAM_DOMAIN;
  const audience = env.ACCESS_AUD;
  if (!teamDomain || !audience) {
    return deny("Cloudflare Access is not configured for this Worker");
  }

  const token = request.headers.get(ACCESS_JWT_HEADER);
  if (!token) {
    return deny("missing Cloudflare Access token");
  }

  try {
    const { payload } = await jwtVerify(token, getKey ?? teamKeys(teamDomain), {
      issuer: `https://${teamDomain}`,
      audience,
    });
    // Service-token JWTs carry no email; only signed-in people get through.
    if (typeof payload.email !== "string" || payload.email === "") {
      return deny("Cloudflare Access token has no user identity");
    }
    return { ok: true, identity: payload.email };
  } catch {
    return deny("invalid Cloudflare Access token");
  }
}
