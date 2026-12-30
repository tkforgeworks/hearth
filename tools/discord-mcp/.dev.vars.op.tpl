# 1password: TKForgeWorks/Hearth Admin (dev)
#
# Template for local `wrangler dev` secrets. Render it, never commit the
# result (.dev.vars is gitignored):
#
#   op inject -i .dev.vars.op.tpl -o .dev.vars
#
# References use the item ID, not its name: "(dev)" is not a character
# 1Password secret references accept, and an ID survives a rename.
# TKFW-99 gate G1: replace <hearth-admin-dev-item-id> once the item exists.

# Lets requests to localhost through without Cloudflare Access. Only ever
# set here: the Worker honours it for loopback hostnames only.
LOCAL_DEV=1
DISCORD_BOT_TOKEN=op://TKForgeWorks/<hearth-admin-dev-item-id>/token
