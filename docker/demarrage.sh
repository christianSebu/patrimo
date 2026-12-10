#!/bin/sh
# Démarrage du conteneur : clés propres à l'instance, base à jour, appli.
set -e

# Clés tirées au hasard au premier démarrage puis conservées sur le volume
# /data : ENCRYPTION_KEY ne doit jamais changer (IBAN et secrets chiffrés
# deviendraient illisibles). Une valeur fournie dans .env reste prioritaire.
CLES=/data/cles.env
if [ ! -f "$CLES" ]; then
  umask 077
  node -e '
    const c = require("node:crypto");
    console.log("GEN_AUTH_SECRET=" + c.randomBytes(32).toString("base64"));
    console.log("GEN_ENCRYPTION_KEY=" + c.randomBytes(32).toString("base64"));
    console.log("GEN_CRON_SECRET=" + c.randomBytes(32).toString("hex"));
  ' > "$CLES.tmp"
  mv "$CLES.tmp" "$CLES"
  echo "Clés de l'instance créées dans le volume (/data/cles.env)."
fi
. "$CLES"
export AUTH_SECRET="${AUTH_SECRET:-$GEN_AUTH_SECRET}"
export ENCRYPTION_KEY="${ENCRYPTION_KEY:-$GEN_ENCRYPTION_KEY}"
export CRON_SECRET="${CRON_SECRET:-$GEN_CRON_SECRET}"

# Migrations et données initiales : rejouables, n'écrasent rien.
npx prisma migrate deploy --config prisma7.config.ts
npx prisma db seed --config prisma7.config.ts

exec npx next start -p 3000
