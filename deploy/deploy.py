#!/usr/bin/env python3
"""Publish static files to the existing Tencent host without restarting its gateway."""
import datetime
from pathlib import Path
import shlex
import subprocess
import sys
import tarfile
import tempfile

root = Path(__file__).resolve().parents[1]
host = sys.argv[1] if len(sys.argv) > 1 else 'tencent'
release = datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%d-%H%M%S')
ssh = ['ssh', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=15', host]

def run(args, **kwargs):
    subprocess.run(args, check=True, **kwargs)

def keep(info):
    return None if info.name.endswith('/.DS_Store') or Path(info.name).name.startswith('._') else info

with tempfile.TemporaryDirectory(prefix='personal-site-') as tmp:
    site = Path(tmp) / 'dist'
    run(['node', str(root / 'build.cjs'), str(site)])
    archive = Path(tmp) / 'site.tar.gz'
    with tarfile.open(archive, 'w:gz') as tar:
        for name in ('index.html', 'pages', 'assets', 'static', 'LICENSE'):
            tar.add(site / name, arcname=name, filter=keep)
    remote_archive = f'/tmp/personal-site-{release}.tar.gz'
    remote_config = f'/tmp/personal-site-{release}.nginx.conf'
    run(['scp', str(archive), f'{host}:{remote_archive}'])
    run(['scp', str(root/'deploy/nginx.conf'), f'{host}:{remote_config}'])
    script = r'''
set -euo pipefail
release="$1"
base=/opt/personal-site
sudo -n mkdir -p "$base/releases"
sudo -n chown "$(id -un):$(id -gn)" "$base" "$base/releases"
test ! -e "$base/releases/$release"
mkdir "$base/releases/$release"
tar -xzf "/tmp/personal-site-$release.tar.gz" -C "$base/releases/$release"
test -s "$base/releases/$release/index.html"
sudo -n docker network inspect chargemeal_default >/dev/null
sudo -n docker run --rm --network none --entrypoint nginx \
    -v "/tmp/personal-site-$release.nginx.conf:/etc/nginx/conf.d/default.conf:ro" \
    -v "$base:/srv:ro" nginx:1.28-alpine -t
if sudo -n docker container inspect personal-site-web >/dev/null 2>&1; then
    sudo -n docker inspect personal-site-web --format '{{range .Mounts}}{{.Source}} {{end}}' | grep -F "$base" >/dev/null
fi
cat "/tmp/personal-site-$release.nginx.conf" > "$base/nginx.conf"
ln -s "releases/$release" "$base/current.next"
mv -Tf "$base/current.next" "$base/current"
if sudo -n docker container inspect personal-site-web >/dev/null 2>&1; then
    sudo -n docker exec personal-site-web nginx -t
    sudo -n docker exec personal-site-web nginx -s reload
else
    sudo -n docker run -d --name personal-site-web --restart unless-stopped \
        --network chargemeal_default -p 127.0.0.1:18080:80 \
        -v "$base:/srv:ro" \
        -v "$base/nginx.conf:/etc/nginx/conf.d/default.conf:ro" nginx:1.28-alpine
fi
curl --fail --silent --show-error --retry 3 --retry-connrefused http://127.0.0.1:18080/ >/dev/null
rm "/tmp/personal-site-$release.tar.gz" "/tmp/personal-site-$release.nginx.conf"
printf 'Published release %s at %s/current\n' "$release" "$base"
'''
    # Send LF verbatim: Windows text-mode pipes would insert CR before each LF.
    run(ssh + ['bash -se -- ' + shlex.quote(release)], input=script.encode('utf-8'))
