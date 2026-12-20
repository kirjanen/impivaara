#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
site=/var/www/impivaara
src=/opt/impivaara/server/src
conf=/etc/caddy/Caddyfile
test -s build/index.html
test -s server/src/privacy.js
/usr/local/bin/node --check deploy/backup.mjs
migration=server/migrations/007_recovery.sql
test -s "$migration"
installed=/opt/impivaara/$migration
if [[ -f $installed ]]; then cmp "$migration" "$installed"; fi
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
sudo cp -a "$conf" "$src/app.js" "$src/auth.js" "$site" "$save/"
if [[ -f $src/privacy.js ]]; then sudo cp -a "$src/privacy.js" "$save/"; fi
rollback() {
    trap - ERR
    echo "Restoring from $save" >&2
    sudo cp -a "$save/Caddyfile" "$conf"
    sudo cp -a "$save/app.js" "$save/auth.js" "$src/"
    if sudo test -f "$save/privacy.js"; then sudo cp -a "$save/privacy.js" "$src/"; fi
    sudo cp -a "$save/impivaara/." "$site/"
    sudo systemctl restart impivaara
    sudo systemctl reload caddy
}
trap rollback ERR
# Additive migration. Keep the migration file on rollback so the previous
# application can still verify the database migration history.
sudo install -m 644 "$migration" "$installed"
sudo install -m 644 server/src/app.js server/src/auth.js server/src/privacy.js "$src/"
sudo cp -R build/. "$site/"
sudo install -m 644 deploy/Caddyfile "$conf"
sudo systemctl restart impivaara
curl -fsS --retry 5 --retry-connrefused --retry-delay 1 http://127.0.0.1:3000/api/v1/health
sudo systemctl reload caddy
host=impivaara.mikrowatti.fi
check() {
    curl -sS --max-time 10 --resolve "$host:443:127.0.0.1" "$@" "https://$host$path"
}
path=/impivaara/api/v1/health
check -f | grep -F '"database":"ok"'
path=/api/v1/health
[[ $(check -o /dev/null -w '%{http_code}') == 404 ]]
path=/
check -f | cmp - build/index.html
check -fI | grep -iq '^content-security-policy:'
trap - ERR
echo 'Deployment checked.'
