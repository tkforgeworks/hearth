/** Bindings for the discord-mcp Worker; values come from wrangler.jsonc. */
export interface Env {
  /** The hostname this Worker serves, checked against the Host header. */
  PUBLIC_HOSTNAME: string;
  /** Cloudflare Access team domain, e.g. tkforgeworks.cloudflareaccess.com. */
  ACCESS_TEAM_DOMAIN: string;
  /** Audience (AUD) tag of the Access application in front of this Worker. */
  ACCESS_AUD: string;
  DISCORD_APPLICATION_ID: string;
  DISCORD_GUILD_ID: string;
  /** Worker secret. Unused by the TKFW-99 skeleton. */
  DISCORD_BOT_TOKEN?: string;
  /** Set only in a local .dev.vars; see gate.ts. */
  LOCAL_DEV?: string;
}
