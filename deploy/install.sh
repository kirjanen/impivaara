#!/bin/sh
set -eu
cd "$(dirname "$0")"
test "$(id -u)" -eq 0
test -f /var/lib/impivaara/impivaara.db
/usr/local/bin/node --check backup.mjs
install -d -m 700 -o root -g root /var/backups/impivaara
install -m 644 backup.mjs /usr/local/lib/impivaara-backup.mjs
install -m 755 impivaara-db /usr/local/sbin/impivaara-db
install -m 644 impivaara-backup.service impivaara-backup.timer /etc/systemd/system/
systemctl daemon-reload
systemctl start impivaara-backup.service
systemctl enable --now impivaara-backup.timer
systemctl list-timers impivaara-backup.timer
ls -lh /var/backups/impivaara/
