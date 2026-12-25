#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
site=/var/www/impivaara
src=/opt/impivaara/server/src
conf=/etc/caddy/Caddyfile
test -s build/index.html
test -s server/src/privacy.js
/usr/local/bin/node --check deploy/backup.mjs
migration=server/migrations/008_generator_v2.sql
test -s src/seeds.js
test -s server/src/calendar.js
for old in server/migrations/00[1-7]_*.sql; do
    diff --strip-trailing-cr -q "$old" "/opt/impivaara/$old"
done
test -s "$migration"
installed=/opt/impivaara/$migration
if [[ -f $installed ]]; then diff --strip-trailing-cr -q "$migration" "$installed"; fi
if grep -Fq 'Luonnos – ylläpitäjän tiedot puuttuvat.' build/assets/*.js; then
    echo "Missing public privacy contact. See deploy/DOMAIN.md." >&2
    exit 1
fi
test -s "$site/index.html"
systemctl show impivaara -p Environment --value | grep -Eq '(^| )NODE_ENV=production( |$)'
systemctl show impivaara -p Environment --value | grep -Eq '(^| )IMPIVAARA_DB=/var/lib/impivaara/impivaara\.db( |$)'
sudo -u impivaara test -s /var/lib/impivaara/impivaara.db
sudo caddy validate --config deploy/Caddyfile --adapter caddyfile
sudo diff -u "$conf" deploy/Caddyfile || test "$?" = 1
read -rp 'Replace current Caddyfile and deploy Impivaara? Type yes: ' answer
[[ $answer == yes ]]
sudo /usr/local/sbin/impivaara-db backup
# Keep the recovery tool current even when rolling back the web application.
sudo install -m 644 deploy/backup.mjs /opt/impivaara/deploy/backup.mjs
sudo install -m 644 deploy/backup.mjs /usr/local/lib/impivaara-backup.mjs
save=$(sudo mktemp -d /var/backups/impivaara-domain.XXXXXXXX)
echo "Rollback directory: $save"
sudo cp -a "$conf" "$site" "$save/"
sudo cp -a "$src" "$save/backend"
sudo cp -a /opt/impivaara/src "$save/shared"
rollback() {
    trap - ERR
    echo "Restoring from $save" >&2
    sudo cp -a "$save/Caddyfile" "$conf"
    sudo cp -a "$save/backend/." "$src/"
    sudo cp -a "$save/shared/." /opt/impivaara/src/
    sudo cp -a "$save/impivaara/." "$site/"
    sudo systemctl restart impivaara
    sudo systemctl reload caddy
}
trap rollback ERR
sudo cp -R server/src/. "$src/"
sudo cp -R src/. /opt/impivaara/src/
sudo cp -R build/. "$site/"
sudo install -m 644 deploy/Caddyfile "$conf"
sudo systemctl reload caddy
# From here on a file-only rollback would mix old code with a new database.
trap 'echo "Check schema and service before manual recovery from $save" >&2' ERR
sudo install -m 644 "$migration" "$installed"
sudo systemctl restart impivaara
curl -fsS --retry 5 --retry-connrefused --retry-delay 1 http://127.0.0.1:3000/api/v1/health
host=impivaara.mikrowatti.fi
check() {
    curl -sS --max-time 10 --resolve "$host:443:127.0.0.1" "$@" "https://$host$path"
}
path=/impivaara/api/v1/health
check -f | grep -F '"database":"ok"' | grep -F '"schemaVersion":8'
path=/api/v1/health
[[ $(check -o /dev/null -w '%{http_code}') == 404 ]]
path=/
check -f | cmp - build/index.html
check -fI | grep -iq '^content-security-policy:'
trap - ERR
echo 'Deployment checked.'
