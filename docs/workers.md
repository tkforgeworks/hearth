# Cloudflare Workers runbook

How hearth's Worker tools are hosted, configured, run locally and deployed.
Set up in [TKFW-99](https://tkforgeworks.atlassian.net/browse/TKFW-99).

## Layout

A Worker tool is a folder under `tools/` with its own `package.json` and a
`wrangler.jsonc`. Each tool has two deployed Workers, one per wrangler `env`:

| Environment | Worker name | Hostname | Discord app | Discord server |
|---|---|---|---|---|
| `dev` | `hearth-<tool>-dev` | `<tool>-dev.tkforgeworks.com` | Hearth Admin (dev) | Hearth Test |
| `production` | `hearth-<tool>` | `<tool>.tkforgeworks.com` | Hearth Admin | TK ForgeWorks |

The top level of `wrangler.jsonc` is for local `wrangler dev` only. Hostnames
are Workers custom domains (`routes` with `custom_domain: true`); `workers_dev`
and preview URLs are off, so a Worker is reachable only on its hostname,
behind Cloudflare Access.

The account is on the Workers Free plan.

| Tool | Status |
|---|---|
| `discord-mcp` | Skeleton (`ping` only), TKFW-99. Discord tools come with [TKFW-124](https://tkforgeworks.atlassian.net/browse/TKFW-124). |

## Discord

- The **TK ForgeWorks** Developer Team owns every hearth application.
- **Hearth Admin (dev)** is in the **Hearth Test** server only.
  **Hearth Admin** (prod) is invited to the TK ForgeWorks server in TKFW-124,
  once its scoped permission set is final. Neither gets Administrator.
- Hearth Test is built from a server template of production (roles,
  channels, permissions; no Onboarding or AutoMod), and replaces the earlier
  private test server. Server ID: _pending, TKFW-99 manual step 4_.
- A slash-command tool that receives interactions puts its application's
  public key in wrangler `vars` (it is not a secret) and checks requests with
  `verifyDiscordRequest` from `@hearth/discord-common`.

## Secrets

1Password is the only store, vault **TKForgeWorks**. Reference items by ID in
`op://` references: names like `Hearth Admin (dev)` contain characters secret
references don't accept, and an ID survives a rename.

| Item | Fields | Used for |
|---|---|---|
| Hearth Admin (dev) | `token`, `app_id`, `public_key` | Dev Worker secret `DISCORD_BOT_TOKEN`; local `.dev.vars` |
| Hearth Admin (prod) | `token`, `app_id`, `public_key` | Production Worker secret `DISCORD_BOT_TOKEN` |
| Cloudflare API token – hearth deploy | `credential` | `CLOUDFLARE_API_TOKEN` on the `dev` and `production` GitHub environments |
| GitHub OAuth – Cloudflare Access | `client_id`, `client_secret` | The GitHub login method in Zero Trust |

**Worker secrets** are set by hand and never pass through CI:

```bash
cd tools/<tool>
op read "op://TKForgeWorks/<item-id>/token" | npx wrangler secret put DISCORD_BOT_TOKEN --env dev
```

**CI secrets** live on the GitHub environments, not the repo:

```bash
op read "op://TKForgeWorks/<item-id>/credential" | gh secret set CLOUDFLARE_API_TOKEN --env dev -R tkforgeworks/hearth
gh variable set CLOUDFLARE_ACCOUNT_ID --env dev --body <account-id> -R tkforgeworks/hearth
```

Repeat with `--env production`.

## Local development

```bash
cd tools/<tool>
op inject -i .dev.vars.op.tpl -o .dev.vars   # gitignored; never commit it
npm run dev                                  # wrangler dev on http://localhost:8787
```

`.dev.vars` sets `LOCAL_DEV=1`, which lets requests to a loopback hostname
through without Cloudflare Access. The Worker ignores it for any other
hostname, and it is never set in `wrangler.jsonc`, so a deployed Worker always
requires Access. Without `.dev.vars`, local requests get the same 401 as an
unauthenticated deployed one.

Check the MCP endpoint by hand:

```bash
curl -s http://localhost:8787/mcp -H 'content-type: application/json' \
  -H 'accept: application/json, text/event-stream' -H 'mcp-protocol-version: 2025-06-18' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"ping","arguments":{}}}'
```

Tests run in Node (`npm test -w @hearth/<tool>`). `npm run build` bundles the
dev Worker with `wrangler deploy --dry-run`, so CI catches bundling errors
without a Cloudflare token.

## Deploying

`.github/workflows/deploy.yml` calls the org reusable workflow
[`deploy-worker.yml`](https://github.com/tkforgeworks/.github#worker-deploys-cloudflare):

- **dev:** every merge to `main` deploys the tools it changed. A change to
  `packages/`, the root `package.json`/`package-lock.json` or
  `tsconfig.base.json` deploys every Worker tool.
- **production:** Actions → Deploy → Run workflow, pick the tool. The
  `production` environment waits for Tim's approval (Review deployments →
  Approve and deploy). Deploys that follow releases come with TKFW-100.

The deploy workflow is not a required check on `main`.

## Cloudflare Access

Zero Trust team domain: `tkforgeworks.cloudflareaccess.com`. Sign-in methods:
one-time PIN and GitHub.

Each deployed hostname has its own Access application that allows only Tim.
Access adds a signed `Cf-Access-Jwt-Assertion` header to every request it lets
through; the Worker checks it against the team's keys, the team issuer and the
application's audience tag (`ACCESS_AUD` in `wrangler.jsonc`). The check fails
closed: with `ACCESS_TEAM_DOMAIN` or `ACCESS_AUD` empty, every request gets a
401. Service-token JWTs (no email) are refused.

How the Claude custom connector signs in through Access is being proven in
TKFW-99; the route that works is recorded on TKFW-124 and here.

## Adding a Worker tool

1. Create `tools/<name>/` with `package.json` (`typecheck`, `test`, and a
   `build` that runs `wrangler deploy --dry-run --env dev --outdir dist`),
   `tsconfig.json` (types `@cloudflare/workers-types`), `wrangler.jsonc` with
   `dev` and `production` envs, and `.dev.vars.op.tpl` if it needs secrets.
2. Create the Access application for each hostname and set `ACCESS_AUD`.
3. Set its Worker secrets for each environment (above).
4. Merge to `main`: the dev deploy picks it up because it has a
   `wrangler.jsonc`.
