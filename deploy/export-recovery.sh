#!/bin/bash
set -euo pipefail
umask 077
[[ $1 =~ ^/var/tmp/impivaara-[0-9a-f]{32}$ ]]
dir=$1
mkdir -m 700 "$dir"
trap 'rm -rf -- "$dir"' EXIT
cd /
for path in opt/impivaara/{package.json,package-lock.json,server/src/start.js,deploy/install.sh} \
    var/www/impivaara/index.html etc/caddy/Caddyfile; do
    test -s "$path" || { echo "Missing $path" >&2; exit 1; }
done
mkdir "$dir/recovery"
cd "$dir/recovery"
node=/usr/local/bin/node
"$node" --input-type=module -e '
  import { run } from "/usr/local/lib/impivaara-backup.mjs";
  await run({file:"/var/lib/impivaara/impivaara.db", dir:process.cwd()}, "backup");
'
mv impivaara-*.db.gz impivaara.db.gz
{
    date -u
    cat /etc/os-release
    uname -m
    "$node" -v
    caddy version
    id impivaara
    stat -c '%U:%G %a %n' /opt/impivaara /var/www/impivaara /var/lib/impivaara
} > versions.txt
cd /
paths=(opt/impivaara var/www/impivaara etc/caddy
    etc/systemd/system/impivaara{.service,-backup.service,-backup.timer}
    usr/local/lib/impivaara-backup.mjs usr/local/sbin/impivaara-db)
for path in etc/impivaara etc/default/impivaara etc/systemd/system/{caddy.service,impivaara.service,impivaara-backup.service,impivaara-backup.timer}.d; do
    if [[ -e $path ]]; then paths+=("$path"); fi
done
tar --exclude='opt/impivaara/.git' -czf "$dir/server.tar.gz" "${paths[@]}" -C "$dir" recovery
cd "$dir"
rm -r recovery
sha256sum server.tar.gz > server.sha256
chown "$SUDO_UID:$SUDO_GID" server.tar.gz server.sha256
chown "$SUDO_UID:$SUDO_GID" "$dir"
trap - EXIT
