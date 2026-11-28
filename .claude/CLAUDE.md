# Hearth — Claude Reference

## What this is

Discord tooling for TK ForgeWorks: bots and other tools for the company's
servers and servers its people take part in, plus ideas for what to build
next. Greenfield as of 2026-11-03: repo set up to org standards, no tools or
code yet.

## Stack & commands

TypeScript on Node 22 (`.nvmrc`), one npm workspace (TKFW-98). Members are
`packages/*` (shared libraries, e.g. `@hearth/discord-common`) and `tools/*`
(one folder per tool). Root scripts fan out with `--workspaces --if-present`,
so a member only defines the scripts it needs. CI is `.github/workflows/ci.yml`
calling the org `ci-typescript.yml`; it runs lint (non-blocking), typecheck,
test, `npm audit --omit=dev --audit-level=high` and build.

| Task | Command |
|---|---|
| Install | `npm ci` |
| Lint | `npm run lint` (ESLint flat config at the root) |
| Typecheck | `npm run typecheck` |
| Test | `npm test` (Vitest) |
| Build | `npm run build` |
| One member | `npm run <script> -w @hearth/discord-common` |

- Shared devDependencies (TypeScript, ESLint, Vitest, `@types/node`) live in
  the root `package.json`; members add only their own runtime deps.
- Members extend `tsconfig.base.json` and import siblings with `.ts`
  extensions (`rewriteRelativeImportExtensions` rewrites them on build).
- `verifyDiscordRequest` takes the public key from trusted config only, never
  from the request (Ed25519 degenerate keys accept forged signatures).

## Repo & process conventions (org standard)

- **Jira: project TKFW ("TKForgeWorks"), shared with other company work.
  Every hearth ticket MUST carry the `discord` label** (keep any other
  labels). Filter: `project = TKFW AND labels = discord`. Move a ticket to
  *In Progress* when its branch opens. **Never close a ticket unless asked** —
  comment "Actions taken" + commit hash and leave it for the human to verify.
- Branching (**deviation** from `tkforgeworks/.github/docs/branching-and-release.md`,
  recorded in `.github/org-standards.yml`): hearth holds several tools, each
  versioned and released on its own, so there is **no repo-wide
  `vX.Y.Z/main` release branch**. Topic branches are
  `feature/TKFW-N-short-topic`, cut from `main` and PR'd into `main`.
- `main` is protected by the org repository ruleset (id 26504718): PR-only,
  no force-push or deletion, **no bypass actors** (not even admins).
  Required check: **`validate / validate`** (strict: the branch must be up to
  date with `main`). If the CI job is renamed, `PUT` the ruleset with the new
  name in the same PR, or every PR blocks forever (standard:
  `tkforgeworks/.github/docs/branch-protection-ruleset.md`). Topic branches
  are deleted automatically when their PR merges (repo setting).
- CI consumes the shared reusable workflows
  `tkforgeworks/.github/.github/workflows/<ci-typescript|ci-python>.yml@main`.
  Don't hand-roll steps that belong in the shared workflow — change it there.
- **Commit subjects are the changelog.** `TKFW-N: Imperative summary`.
  Bug fixes: `TKFW-N: Fix ...`. `ticket-prefix: TKFW` for `release-notes.yml`.
- Releases: per tool, not per repo. No release pipeline exists yet; the org
  release workflows assume one version per repo, so a per-tool release
  workflow is an org-level addition to make before the first tool ships.
  Never hand-edit versions or push tags by hand once one exists.
- License: **Apache-2.0** (`LICENSE` is the verbatim Apache text — never
  edit it). Image assets (`.svg`/`.png`/etc.) are **all rights reserved** via
  `NOTICE`. Manifest `license` fields must say `Apache-2.0`. Standard:
  `tkforgeworks/.github/docs/licensing.md`.
- Update this file as the last step of closing any ticket that changed
  conventions, architecture, or status.

## Architecture decisions (locked)

- Multi-tool repo with per-tool versioning and releases; no repo-wide
  release branch (2026-11-03, TKFW-95).
- One npm workspace for all tools, using the org `ci-typescript.yml`
  unchanged: one CI job, one required check. No per-tool CI matrix
  (2026-11-28, TKFW-98).

## Current status

TKFW-95: repo bootstrapped to org standards (licensing, templates, `main`
ruleset). TKFW-96: proposed tooling and stack in the README. TKFW-98: npm
workspace, `@hearth/discord-common` (request signature verification), org
CI, and the required check on `main`. No tools yet.

All planned work sits under epic TKFW-97 (TKFW-98..109; the README lists
them). Tickets still labelled `needs-spec` get a full spec from the user
before work starts — don't build from one. Groundwork next: TKFW-99 (dev
app + Workers hosting), TKFW-100 (per-tool releases).
