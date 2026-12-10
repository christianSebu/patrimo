#!/bin/sh
# Tâches planifiées (équivalent des crons de vercel.json, heures UTC).
set -e
while [ ! -f /data/cles.env ]; do sleep 2; done
. /data/cles.env
SECRET="${CRON_SECRET:-$GEN_CRON_SECRET}"
appel="wget -q -O - -T 600 --header 'Authorization: Bearer $SECRET'"
cat > /etc/crontabs/root <<CRON
0 6 * * * $appel http://app:3000/api/cron/sync
0 7 1 * * $appel http://app:3000/api/cron/property-valuations
CRON
chmod 600 /etc/crontabs/root
echo "Tâches planifiées : synchro chaque jour à 6 h, estimation le 1er du mois à 7 h (UTC)."
exec crond -f -l 8
